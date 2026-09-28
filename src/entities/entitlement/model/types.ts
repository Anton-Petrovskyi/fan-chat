import type { Access } from '@/shared/api'

// `Access` belongs to the billing contract in `shared/api`; the client caches what the backend said.
export type { Access }

export type PurchaseFlow = 'idle' | 'purchasing' | 'restoring'

export type EntitlementError = {
  code: 'cancelled' | 'failed' | 'rejected'
  message: string
}

/**
 * The client's view of paid access. `access` changes only when the billing backend confirms;
 * the machine and the store that drive it arrive in Chunk 4.
 */
export type Entitlement = {
  access: Access
  /** Never persisted: a restart always starts idle. */
  flow: PurchaseFlow
  /** The store said "paid"; the backend has not confirmed yet. */
  pendingTransactionId: string | null
  /** Transactions already applied, so a repeated confirmation changes nothing. */
  processedTransactionIds: readonly string[]
  lastError: EntitlementError | null
}
