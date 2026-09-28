import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'

import type { EntitlementEvent, EntitlementStore } from '@/entities/entitlement'
import { confirmationFailureEvent, storeFailureEvent } from '@/features/paywall/lib/failure-events'
import type { BillingBackend, Product, PurchaseStore, PurchaseTransaction } from '@/shared/api'
import { logger, tryCatch } from '@/shared/lib'

/** The paywall's products. Loaded on demand, never persisted. */
export type ProductCatalog = {
  status: 'idle' | 'loading' | 'ready' | 'failed'
  products: readonly Product[]
}

export type PurchaseFlowDeps = {
  purchaseStore: PurchaseStore
  billingBackend: BillingBackend
  entitlement: EntitlementStore
}

/**
 * Purchase, restore and confirmation, driven through the entitlement machine. The store's answer
 * only makes a transaction pending; access comes from the backend alone.
 * One flow at a time: a call while another runs returns at once. The busy flag covers the moment
 * before the machine has left `idle`; the machine's own guards cover everything else.
 */
export class PurchaseFlow {
  readonly catalog: StoreApi<ProductCatalog> = createStore<ProductCatalog>()(() => ({
    status: 'idle',
    products: [],
  }))
  private busy = false
  private readonly purchaseStore: PurchaseStore
  private readonly billingBackend: BillingBackend
  private readonly entitlement: EntitlementStore

  constructor({ purchaseStore, billingBackend, entitlement }: PurchaseFlowDeps) {
    this.purchaseStore = purchaseStore
    this.billingBackend = billingBackend
    this.entitlement = entitlement
  }

  async loadProducts(): Promise<void> {
    if (this.catalog.getState().status === 'loading') return
    this.catalog.setState({ status: 'loading' })
    const [error, products] = await tryCatch(() => this.purchaseStore.getProducts())
    if (error) {
      logger.warn('Products could not be loaded', error)
      this.catalog.setState({ status: 'failed' })
      return
    }
    this.catalog.setState({ status: 'ready', products })
  }

  purchase(productId: string): Promise<void> {
    return this.exclusive(async () => {
      if (!(await this.dispatch({ type: 'purchaseStarted' }))) return
      const [error, transaction] = await tryCatch(() => this.purchaseStore.purchase(productId))
      if (error) {
        await this.dispatch(storeFailureEvent(error))
        return
      }
      await this.dispatch({ type: 'storeSucceeded', transactionId: transaction.transactionId })
      // Not confirming means the transaction was already applied, or a reset dropped this flow.
      if (this.entitlement.getState().flow === 'confirming') await this.confirm(transaction.transactionId)
    })
  }

  /**
   * Asks the backend about the store account's transactions, newest first, until one grants
   * access. Stops early when the backend cannot be reached; that transaction stays pending.
   */
  restore(): Promise<void> {
    return this.exclusive(async () => {
      if (!(await this.dispatch({ type: 'restoreStarted' }))) return
      const [error, transactions] = await tryCatch(() => this.purchaseStore.restore())
      if (error) {
        await this.dispatch(storeFailureEvent(error))
        return
      }
      for (const { transactionId } of newestFirst(transactions)) {
        const answered = await this.confirm(transactionId)
        const { flow, access } = this.entitlement.getState()
        if (!answered || flow !== 'restoring' || access.kind === 'active') break
      }
      await this.dispatch({ type: 'restoreFinished' })
    })
  }

  /** Confirms the transaction left pending by a restart or an unreachable backend ("Try again"). */
  resumePending(): Promise<void> {
    return this.exclusive(async () => {
      if (!(await this.dispatch({ type: 'confirmationStarted' }))) return
      const { pendingTransactionId } = this.entitlement.getState()
      if (pendingTransactionId !== null) await this.confirm(pendingTransactionId)
    })
  }

  /**
   * Re-reads access from the backend, which owns it; the entitlement is only a cache. Not a flow:
   * the machine applies the answer between flows and drops it if a confirmation landed meanwhile.
   * On any error the cache stays as it is.
   */
  async syncAccess(): Promise<void> {
    const expected = this.entitlement.getState().access
    const [error, access] = await tryCatch(() => this.billingBackend.getAccess())
    if (error) return logger.info('Access was not synced; keeping the cached access', error)
    await this.dispatch({ type: 'accessSynced', access, expected })
  }

  /** Returns false when the backend could not be asked. */
  private async confirm(transactionId: string): Promise<boolean> {
    const [error, access] = await tryCatch(() => this.billingBackend.confirmPurchase(transactionId))
    if (error) {
      const event = confirmationFailureEvent(transactionId, error)
      await this.dispatch(event)
      return event.type !== 'backendUnreachable'
    }
    await this.dispatch({ type: 'backendConfirmed', transactionId, access })
    return true
  }

  /** Resolves `false` when the machine ignored the event (for a start event: another flow runs). */
  private dispatch(event: EntitlementEvent): Promise<boolean> {
    return this.entitlement.getState().dispatch(event)
  }

  private async exclusive(task: () => Promise<void>): Promise<void> {
    if (this.busy) return
    this.busy = true
    const [error] = await tryCatch(task)
    this.busy = false
    if (error) logger.error('The purchase flow stopped unexpectedly', error)
  }
}

function newestFirst(transactions: readonly PurchaseTransaction[]): PurchaseTransaction[] {
  return [...transactions].sort((a, b) => b.purchasedAt - a.purchasedAt)
}
