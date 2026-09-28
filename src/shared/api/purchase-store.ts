export type Product = {
  id: string
  title: string
  description: string
  /** Localised by the store, shown as is ("$9.99"). */
  displayPrice: string
  period: 'month'
}

export type PurchaseTransaction = {
  transactionId: string
  productId: string
  purchasedAt: number
}

/**
 * The platform store (StoreKit, Play Billing). It takes the money and reports a transaction, but it
 * never grants access: only `BillingBackend` does.
 */
export type PurchaseStore = {
  getProducts(): Promise<readonly Product[]>
  /** Resolves with the transaction, or rejects with `UserCancelled` or `PurchaseFailed`. */
  purchase(productId: string): Promise<PurchaseTransaction>
  /** Earlier transactions of this store account, oldest first. */
  restore(): Promise<readonly PurchaseTransaction[]>
}
