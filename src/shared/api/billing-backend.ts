/** Paid access as the backend sees it. */
export type Access = { kind: 'none' } | { kind: 'active'; productId: string; grantedAt: number }

/** Our server's side of payments: validates store transactions and is the only source of access. */
export type BillingBackend = {
  /**
   * Validates a store transaction and resolves with the resulting access once it is confirmed,
   * which may take a while. Idempotent per transaction id. Rejects with `NetworkError` or
   * `ApiError` (`SERVER_ERROR` is worth retrying, `PAYMENT_REQUIRED` means the transaction is unknown).
   */
  confirmPurchase(transactionId: string): Promise<Access>
  getAccess(): Promise<Access>
}
