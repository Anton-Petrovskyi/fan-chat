import { SimulatedNetwork } from '@/mocks/simulated-network'
import { ApiError } from '@/shared/api'
import type { Access, BillingBackend, FaultInjection } from '@/shared/api'
import { CONFIRMATION_DELAY_MS } from '@/shared/config'
import { assertNever, createSerialQueue, isRecord, logger, tryCatch } from '@/shared/lib'
import type { Clock } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

import type { TransactionLookup } from './mock-purchase-store'

/** A validated transaction. Access starts at `confirmAt`, which is later than now in "delayed" mode. */
type Confirmation = { productId: string; confirmAt: number }

/** Persisted under `STORAGE_KEYS.serverBilling`, so a pending confirmation survives a restart. */
type BillingState = { confirmations: Readonly<Record<string, Confirmation>> }

export type MockBillingBackendOptions = {
  storage: KeyValueStorage
  clock: Clock
  faults: FaultInjection
  transactions: TransactionLookup
}

/** Our fake server's billing: the only thing that grants access, once per transaction. */
export class MockBillingBackend implements BillingBackend {
  private state: BillingState
  private readonly storage: KeyValueStorage
  private readonly clock: Clock
  private readonly faults: FaultInjection
  private readonly transactions: TransactionLookup
  private readonly network: SimulatedNetwork
  private readonly writes = createSerialQueue()

  constructor({ storage, clock, faults, transactions }: MockBillingBackendOptions) {
    this.storage = storage
    this.clock = clock
    this.faults = faults
    this.transactions = transactions
    this.network = new SimulatedNetwork(clock, faults)
    this.state = readJson(storage, STORAGE_KEYS.serverBilling, isBillingState) ?? { confirmations: {} }
  }

  confirmPurchase(transactionId: string): Promise<Access> {
    return this.network.request(async () => {
      const confirmation = await this.writes.run(() => this.confirm(transactionId))
      await this.clock.sleep(Math.max(0, confirmation.confirmAt - this.clock.now()))
      return this.readAccess()
    })
  }

  getAccess(): Promise<Access> {
    return this.network.request(() => this.readAccess())
  }

  /** Server-side read for the chat server's quota check. */
  readAccess(): Access {
    return accessAt(this.state, this.clock.now())
  }

  /** Forgets every confirmation and drops requests in flight. */
  async reset(): Promise<void> {
    this.network.dropConnections()
    await this.writes.run(() => this.commit({ confirmations: {} }))
  }

  private async confirm(transactionId: string): Promise<Confirmation> {
    if (Object.hasOwn(this.state.confirmations, transactionId)) {
      return this.state.confirmations[transactionId]
    }
    const transaction = this.transactions.findTransaction(transactionId)
    if (!transaction) throw new ApiError('PAYMENT_REQUIRED', 'The store does not know this transaction')

    const mode = this.faults.get().backendConfirmation
    switch (mode) {
      case 'fail':
        // Nothing is recorded, so the same transaction can be confirmed on a later try.
        throw new ApiError('SERVER_ERROR', 'Simulated confirmation failure')
      case 'immediate':
      case 'delayed': {
        const delay = mode === 'delayed' ? CONFIRMATION_DELAY_MS : 0
        const confirmation = { productId: transaction.productId, confirmAt: this.clock.now() + delay }
        await this.commit({ confirmations: { ...this.state.confirmations, [transactionId]: confirmation } })
        return confirmation
      }
      default:
        return assertNever(mode)
    }
  }

  private async commit(next: BillingState): Promise<void> {
    const [error] = await tryCatch(() => writeJson(this.storage, STORAGE_KEYS.serverBilling, next))
    if (error) {
      logger.warn('The mock billing backend could not persist its state', error)
      throw new ApiError('SERVER_ERROR', 'The billing server could not save the change')
    }
    this.state = next
  }
}

/** Active from the earliest confirmation that has taken effect. */
function accessAt(state: BillingState, now: number): Access {
  let earliest: Confirmation | null = null
  for (const confirmation of Object.values(state.confirmations)) {
    if (confirmation.confirmAt > now) continue
    if (earliest === null || confirmation.confirmAt < earliest.confirmAt) earliest = confirmation
  }
  if (earliest === null) return { kind: 'none' }
  return { kind: 'active', productId: earliest.productId, grantedAt: earliest.confirmAt }
}

function isBillingState(value: unknown): value is BillingState {
  return (
    isRecord(value) &&
    isRecord(value.confirmations) &&
    Object.values(value.confirmations).every(
      (confirmation) =>
        isRecord(confirmation) &&
        typeof confirmation.productId === 'string' &&
        typeof confirmation.confirmAt === 'number'
    )
  )
}
