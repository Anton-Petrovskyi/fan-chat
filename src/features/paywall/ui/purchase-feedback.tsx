import { AccessibilityInfo } from 'react-native'

import type { PurchaseFeedbackKind } from '@/features/paywall/lib/purchase-feedback'
import { usePurchaseFeedback } from '@/features/paywall/model/use-purchase-feedback'
import { haptics } from '@/shared/lib'

/**
 * Speaks purchase progress to VoiceOver and plays a haptic on success and failure. Renders nothing;
 * mounted once at the root, so a confirmation that lands after the sheet closed is still felt.
 */
export function PurchaseFeedback() {
  usePurchaseFeedback(({ kind, haptic }) => {
    AccessibilityInfo.announceForAccessibility(copy[kind])
    if (haptic) haptics.notify(haptic)
  })
  return null
}

const copy = {
  purchasing: 'Purchasing',
  confirming: 'Paid. Confirming your access',
  restoring: 'Restoring purchases',
  activated: 'Subscription active. Unlimited messages',
  ended: 'Your subscription has ended',
  cancelled: 'Purchase cancelled. You were not charged',
  failed: 'Purchase failed. You were not charged',
  rejected: 'We could not verify this purchase',
  unreachable: 'Paid, but access is not confirmed yet. Try again',
  'nothing-to-restore': 'No purchases to restore',
} as const satisfies Record<PurchaseFeedbackKind, string>
