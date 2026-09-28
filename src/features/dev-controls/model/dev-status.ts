import type { Access, EntitlementFlow } from '@/entities/entitlement'
import type { MessageQuota } from '@/entities/message'

/**
 * What the status block shows. The screen reads it from the chat and paywall features and passes
 * it down: this feature imports neither.
 */
export type DevStatus = {
  online: boolean
  /** Outbox items queued or in flight. */
  waiting: number
  failed: number
  lastSeq: number
  /** Confirmed messages the client holds; tells how far a scroll has paged back. */
  loaded: number
  quota: MessageQuota | null
  access: Access['kind']
  flow: EntitlementFlow
  pendingTransactionId: string | null
}
