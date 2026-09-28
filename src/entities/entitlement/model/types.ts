import type { Access } from '@/shared/api'

// `Access` belongs to the billing contract in `shared/api`; the client caches what the backend said.
export type { Access }

/**
 * What the purchase flow is doing right now. `confirming` means the store said "paid" and the
 * backend is being asked; the transaction is in `pendingTransactionId` meanwhile.
 */
export type EntitlementFlow = 'idle' | 'purchasing' | 'confirming' | 'restoring'

/**
 * Why the last flow ended without what the user asked for. The UI picks its copy from `code`;
 * `message` is the technical detail for logs and the accessibility hint.
 * - `cancelled`: the user closed the store sheet. `failed`: the store could not complete it.
 * - `rejected`: the backend refused the transaction for good.
 * - `unreachable`: the backend could not be asked; the transaction stays pending for "Try again".
 * - `nothing-to-restore`: restore found no transaction that grants access.
 */
export type EntitlementError = {
  code: 'cancelled' | 'failed' | 'rejected' | 'unreachable' | 'nothing-to-restore'
  message: string
}

/**
 * The client's view of paid access. `access` changes only when the billing backend confirms
 * (`entitlementMachine` in `lib/`); `createEntitlementStore` persists it.
 */
export type Entitlement = {
  access: Access
  /** Never persisted: a restart always starts idle. */
  flow: EntitlementFlow
  /** The store said "paid"; the backend has not confirmed yet. Persisted, so a restart resumes it. */
  pendingTransactionId: string | null
  /** Transactions already applied, so a repeated confirmation changes nothing. */
  processedTransactionIds: readonly string[]
  lastError: EntitlementError | null
}
