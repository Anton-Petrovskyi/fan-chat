import type { Entitlement, EntitlementError, EntitlementFlow } from '@/entities/entitlement'
import type { NotificationHaptic } from '@/shared/lib'

/** What just happened, for VoiceOver and a haptic. The UI picks the words. */
export type PurchaseFeedbackKind =
  Exclude<EntitlementFlow, 'idle'> | 'activated' | 'ended' | EntitlementError['code']

export type PurchaseFeedback = { kind: PurchaseFeedbackKind; haptic: NotificationHaptic | null }

/** Cancelling is the user's choice, not a failure: no haptic. */
const ERROR_HAPTIC = {
  cancelled: null,
  failed: 'error',
  rejected: 'error',
  unreachable: 'warning',
  'nothing-to-restore': 'warning',
} as const satisfies Record<EntitlementError['code'], NotificationHaptic | null>

/**
 * The feedback one entitlement change deserves, or null. Access changes speak first: a restore that
 * grants access ends with "activated", not with "the restore finished".
 */
export function getPurchaseFeedback(before: Entitlement, now: Entitlement): PurchaseFeedback | null {
  if (now.access.kind !== before.access.kind) {
    return now.access.kind === 'active'
      ? { kind: 'activated', haptic: 'success' }
      : { kind: 'ended', haptic: null }
  }
  if (now.lastError !== null && now.lastError !== before.lastError) {
    return { kind: now.lastError.code, haptic: ERROR_HAPTIC[now.lastError.code] }
  }
  if (now.flow !== before.flow && now.flow !== 'idle') return { kind: now.flow, haptic: null }
  return null
}
