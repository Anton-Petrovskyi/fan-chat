import { entitlementMachine, INITIAL_ENTITLEMENT } from '@/entities/entitlement'
import type { Access, Entitlement, EntitlementEvent } from '@/entities/entitlement'

import { canRestore, getAccessBadge, getPurchaseButton, getPurchaseNotice } from './purchase-status'

const ACTIVE: Access = { kind: 'active', productId: 'all_access_monthly', grantedAt: 1 }
const PAID: EntitlementEvent[] = [
  { type: 'purchaseStarted' },
  { type: 'storeSucceeded', transactionId: 'tx-1' },
]
const UNREACHABLE: EntitlementEvent = {
  type: 'backendUnreachable',
  transactionId: 'tx-1',
  message: 'offline',
}
const CONFIRMED: EntitlementEvent = { type: 'backendConfirmed', transactionId: 'tx-1', access: ACTIVE }

const after = (...events: EntitlementEvent[]): Entitlement =>
  events.reduce(entitlementMachine, INITIAL_ENTITLEMENT)

/** How a restart finds a purchase the backend had not confirmed: idle, pending, no error yet. */
const RELAUNCHED_PENDING: Entitlement = { ...INITIAL_ENTITLEMENT, pendingTransactionId: 'tx-1' }

describe('getPurchaseButton', () => {
  it.each([
    ['no access', after(), 'subscribe'],
    ['purchasing', after(PAID[0]), 'purchasing'],
    ['store paid, backend confirming', after(...PAID), 'confirming'],
    ['pending right after launch', RELAUNCHED_PENDING, 'confirming'],
    ['backend unreachable, transaction pending', after(...PAID, UNREACHABLE), 'try-again'],
    ['restoring', after({ type: 'restoreStarted' }), 'restoring'],
    ['active', after(...PAID, CONFIRMED), 'active'],
    [
      'active, then a cancelled purchase',
      after(...PAID, CONFIRMED, PAID[0], { type: 'storeCancelled', message: 'x' }),
      'active',
    ],
  ] as const)('%s → %s', (_, entitlement, expected) => {
    expect(getPurchaseButton(entitlement)).toBe(expected)
  })
})

describe('getPurchaseNotice', () => {
  it('explains the last error, else a payment waiting for the backend, else nothing', () => {
    expect(getPurchaseNotice(after(PAID[0], { type: 'storeFailed', message: 'x' }))).toBe('failed')
    expect(getPurchaseNotice(after(...PAID, UNREACHABLE))).toBe('unreachable')
    expect(getPurchaseNotice(after(...PAID))).toBe('confirming')
    expect(getPurchaseNotice(RELAUNCHED_PENDING)).toBe('confirming')
    expect(getPurchaseNotice(after(...PAID, CONFIRMED))).toBeNull()
  })
})

describe('canRestore', () => {
  it('only while no other flow runs', () => {
    expect(canRestore(after())).toBe(true)
    expect(canRestore(after(...PAID))).toBe(false)
  })
})

describe('getAccessBadge', () => {
  it.each([
    ['no access', after(), 'subscribe'],
    ['purchasing, nothing paid yet', after(PAID[0]), 'subscribe'],
    ['store paid, backend confirming', after(...PAID), 'confirming'],
    ['pending right after launch', RELAUNCHED_PENDING, 'confirming'],
    ['backend unreachable, transaction pending', after(...PAID, UNREACHABLE), 'confirming'],
    ['confirmed', after(...PAID, CONFIRMED), 'active'],
    [
      'active, then a restore the backend could not confirm',
      after(...PAID, CONFIRMED, { type: 'restoreStarted' }, { ...UNREACHABLE, transactionId: 'tx-2' }),
      'active',
    ],
  ] as const)('%s → %s', (_, entitlement, expected) => {
    expect(getAccessBadge(entitlement)).toBe(expected)
  })
})
