import type { Entitlement, EntitlementError } from '@/entities/entitlement'
import { assertNever } from '@/shared/lib'

/** What the paywall's main button says. Only `subscribe` and `try-again` can be pressed. */
export type PurchaseButtonKind =
  'subscribe' | 'purchasing' | 'confirming' | 'try-again' | 'restoring' | 'active'

/** The line under the product: why the last flow ended, or that a payment waits for the backend. */
export type PurchaseNoticeKind = EntitlementError['code'] | 'confirming'

export function getPurchaseButton(entitlement: Entitlement): PurchaseButtonKind {
  switch (entitlement.flow) {
    case 'purchasing':
    case 'confirming':
    case 'restoring':
      return entitlement.flow
    case 'idle':
      return idleButton(entitlement)
    default:
      return assertNever(entitlement.flow)
  }
}

/**
 * A pending transaction outranks access: the store took money the backend has not confirmed. With
 * no error yet it is the moment after launch, before the resume starts: still confirming.
 */
function idleButton({ access, pendingTransactionId, lastError }: Entitlement): PurchaseButtonKind {
  if (pendingTransactionId !== null) return lastError === null ? 'confirming' : 'try-again'
  return access.kind === 'active' ? 'active' : 'subscribe'
}

export function getPurchaseNotice({
  flow,
  pendingTransactionId,
  lastError,
}: Entitlement): PurchaseNoticeKind | null {
  if (lastError !== null) return lastError.code
  if (flow === 'confirming' || pendingTransactionId !== null) return 'confirming'
  return null
}

/** What the chat header's access button says: the offer, a payment waiting for the backend, or access. */
export type AccessBadge = 'subscribe' | 'confirming' | 'active'

/**
 * Access the backend granted wins: a Restore that could not reach the backend leaves a pending
 * transaction beside valid access. Otherwise a paid, unconfirmed transaction is not "Subscribe".
 */
export function getAccessBadge({ access, flow, pendingTransactionId }: Entitlement): AccessBadge {
  if (access.kind === 'active') return 'active'
  if (flow === 'confirming' || pendingTransactionId !== null) return 'confirming'
  return 'subscribe'
}

/** Restore is a flow of its own, so it waits until nothing else runs. */
export function canRestore({ flow }: Entitlement): boolean {
  return flow === 'idle'
}
