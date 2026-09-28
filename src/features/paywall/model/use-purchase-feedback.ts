import { useEffect, useEffectEvent } from 'react'

import { getPurchaseFeedback } from '@/features/paywall/lib/purchase-feedback'
import type { PurchaseFeedback } from '@/features/paywall/lib/purchase-feedback'

import { usePaywallRuntime } from './paywall-context'

/** Calls back once for each entitlement change that deserves feedback (see `getPurchaseFeedback`). */
export function usePurchaseFeedback(onFeedback: (feedback: PurchaseFeedback) => void): void {
  const { entitlement } = usePaywallRuntime()
  const handleFeedback = useEffectEvent(onFeedback)

  useEffect(
    () =>
      entitlement.subscribe((now, before) => {
        const feedback = getPurchaseFeedback(before, now)
        if (feedback) handleFeedback(feedback)
      }),
    [entitlement]
  )
}
