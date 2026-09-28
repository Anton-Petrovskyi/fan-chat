import { entitlementMachine, INITIAL_ENTITLEMENT } from '@/entities/entitlement'
import type { Access, Entitlement, EntitlementEvent } from '@/entities/entitlement'

import { getPurchaseFeedback } from './purchase-feedback'
import type { PurchaseFeedback } from './purchase-feedback'

const ACTIVE: Access = { kind: 'active', productId: 'all_access_monthly', grantedAt: 1 }
const NONE: Access = { kind: 'none' }

/** The feedback of each step, in order, skipping steps that deserve none. */
function feedbackOf(start: Entitlement, ...events: EntitlementEvent[]): PurchaseFeedback[] {
  const feedback: PurchaseFeedback[] = []
  events.reduce((before, event) => {
    const now = entitlementMachine(before, event)
    const step = getPurchaseFeedback(before, now)
    if (step) feedback.push(step)
    return now
  }, start)
  return feedback
}

const subscribed: Entitlement = { ...INITIAL_ENTITLEMENT, access: ACTIVE }

describe('getPurchaseFeedback', () => {
  it('a purchase: quiet progress, then a success haptic when the backend grants access', () => {
    expect(
      feedbackOf(
        INITIAL_ENTITLEMENT,
        { type: 'purchaseStarted' },
        { type: 'storeSucceeded', transactionId: 'tx-1' },
        { type: 'backendConfirmed', transactionId: 'tx-1', access: ACTIVE }
      )
    ).toEqual([
      { kind: 'purchasing', haptic: null },
      { kind: 'confirming', haptic: null },
      { kind: 'activated', haptic: 'success' },
    ])
  })

  it('cancelling is neutral; a store failure and a refusal are errors; an unreachable backend is a warning', () => {
    const endings = [
      { type: 'storeCancelled', message: 'x' },
      { type: 'storeFailed', message: 'x' },
    ] as const
    const [cancelled, failed] = endings.map(
      (ending) => feedbackOf(INITIAL_ENTITLEMENT, { type: 'purchaseStarted' }, ending)[1]
    )
    const paid: EntitlementEvent[] = [
      { type: 'purchaseStarted' },
      { type: 'storeSucceeded', transactionId: 'tx-1' },
    ]
    const rejected = feedbackOf(INITIAL_ENTITLEMENT, ...paid, {
      type: 'backendRejected',
      transactionId: 'tx-1',
      message: 'x',
    })[2]
    const unreachable = feedbackOf(INITIAL_ENTITLEMENT, ...paid, {
      type: 'backendUnreachable',
      transactionId: 'tx-1',
      message: 'x',
    })[2]

    expect(cancelled).toEqual({ kind: 'cancelled', haptic: null })
    expect(failed).toEqual({ kind: 'failed', haptic: 'error' })
    expect(rejected).toEqual({ kind: 'rejected', haptic: 'error' })
    expect(unreachable).toEqual({ kind: 'unreachable', haptic: 'warning' })
  })

  it('a restore that grants access ends with "activated"; one that finds nothing says so', () => {
    const granted = feedbackOf(
      INITIAL_ENTITLEMENT,
      { type: 'restoreStarted' },
      { type: 'backendConfirmed', transactionId: 'tx-1', access: ACTIVE },
      { type: 'restoreFinished' }
    )
    const empty = feedbackOf(INITIAL_ENTITLEMENT, { type: 'restoreStarted' }, { type: 'restoreFinished' })

    expect(granted.map((step) => step.kind)).toEqual(['restoring', 'activated'])
    expect(empty.at(-1)).toEqual({ kind: 'nothing-to-restore', haptic: 'warning' })
  })

  it('access the backend removed is announced without a haptic; an unchanged state says nothing', () => {
    expect(feedbackOf(subscribed, { type: 'accessSynced', access: NONE, expected: ACTIVE })).toEqual([
      { kind: 'ended', haptic: null },
    ])
    expect(getPurchaseFeedback(subscribed, subscribed)).toBeNull()
  })
})
