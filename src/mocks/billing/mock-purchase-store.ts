import { PurchaseFailed, UserCancelled } from '@/shared/api'
import type { FaultInjection, Product, PurchaseStore, PurchaseTransaction } from '@/shared/api'
import { MOCK_LATENCY_MS } from '@/shared/config'
import { assertNever, createSerialQueue, isRecord, logger, tryCatch } from '@/shared/lib'
import type { Clock, IdGenerator } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

/** The one product: the subscription behind the design's "Fan in All Access" pill. */
export const ALL_ACCESS_PRODUCT: Product = {
  id: 'all_access_monthly',
  title: 'All Access',
  description: 'Unlimited messages',
  displayPrice: '$9.99',
  period: 'month',
}

/** How a backend looks a transaction up with the store (App Store Server API, Play Developer API). */
export type TransactionLookup = {
  findTransaction(transactionId: string): PurchaseTransaction | null
}

type AppStoreState = { transactions: readonly PurchaseTransaction[] }

export type MockPurchaseStoreOptions = {
  storage: KeyValueStorage
  clock: Clock
  ids: IdGenerator
  faults: FaultInjection
}

/**
 * The platform store and the fan's store account. `purchaseOutcome` decides each purchase; the
 * `offline` flag does not apply, so store results can be shown apart from chat connectivity.
 */
export class MockPurchaseStore implements PurchaseStore, TransactionLookup {
  private transactions: readonly PurchaseTransaction[]
  private readonly storage: KeyValueStorage
  private readonly clock: Clock
  private readonly ids: IdGenerator
  private readonly faults: FaultInjection
  private readonly writes = createSerialQueue()

  constructor({ storage, clock, ids, faults }: MockPurchaseStoreOptions) {
    this.storage = storage
    this.clock = clock
    this.ids = ids
    this.faults = faults
    this.transactions = readJson(storage, STORAGE_KEYS.serverAppStore, isAppStoreState)?.transactions ?? []
  }

  async getProducts(): Promise<readonly Product[]> {
    await this.clock.sleep(MOCK_LATENCY_MS)
    return [ALL_ACCESS_PRODUCT]
  }

  async purchase(productId: string): Promise<PurchaseTransaction> {
    await this.clock.sleep(MOCK_LATENCY_MS)
    if (productId !== ALL_ACCESS_PRODUCT.id) throw new PurchaseFailed(`Unknown product ${productId}`)
    const outcome = this.faults.get().purchaseOutcome
    switch (outcome) {
      case 'cancel':
        throw new UserCancelled()
      case 'fail':
        throw new PurchaseFailed('Simulated store failure')
      case 'success':
        return this.record(productId)
      default:
        return assertNever(outcome)
    }
  }

  async restore(): Promise<readonly PurchaseTransaction[]> {
    await this.clock.sleep(MOCK_LATENCY_MS)
    return this.transactions
  }

  /** A fresh store account (dev tools): earlier purchases are gone, so restore finds nothing. */
  async clearAccount(): Promise<void> {
    await this.writes.run(async () => {
      await this.storage.removeItem(STORAGE_KEYS.serverAppStore)
      this.transactions = []
    })
  }

  findTransaction(transactionId: string): PurchaseTransaction | null {
    return this.transactions.find((transaction) => transaction.transactionId === transactionId) ?? null
  }

  private async record(productId: string): Promise<PurchaseTransaction> {
    const transaction = { transactionId: this.ids.next(), productId, purchasedAt: this.clock.now() }
    const [error] = await tryCatch(() =>
      this.writes.run(async () => {
        const transactions = [...this.transactions, transaction]
        await writeJson(this.storage, STORAGE_KEYS.serverAppStore, { transactions })
        this.transactions = transactions
      })
    )
    if (error) {
      logger.warn('The mock store could not record a purchase', error)
      throw new PurchaseFailed('The store could not record the purchase')
    }
    return transaction
  }
}

function isAppStoreState(value: unknown): value is AppStoreState {
  return (
    isRecord(value) &&
    Array.isArray(value.transactions) &&
    value.transactions.every(
      (transaction) =>
        isRecord(transaction) &&
        typeof transaction.transactionId === 'string' &&
        typeof transaction.productId === 'string' &&
        typeof transaction.purchasedAt === 'number'
    )
  )
}
