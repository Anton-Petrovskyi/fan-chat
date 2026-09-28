import type { Access, Entitlement } from '@/entities/entitlement/model/types'

import { entitlementMachine, INITIAL_ENTITLEMENT } from './entitlement-machine'
import type { EntitlementEvent } from './entitlement-machine'

const ACTIVE: Access = { kind: 'active', productId: 'all_access_monthly', grantedAt: 1_000 }

function run(state: Entitlement, ...events: EntitlementEvent[]): Entitlement {
  return events.reduce(entitlementMachine, state)
}

const paid = (transactionId: string): EntitlementEvent[] => [
  { type: 'purchaseStarted' },
  { type: 'storeSucceeded', transactionId },
]

const confirmed = (transactionId: string): EntitlementEvent => ({
  type: 'backendConfirmed',
  transactionId,
  access: ACTIVE,
})

/** A fan who already bought `tx-1` and has access. */
const subscribed = run(INITIAL_ENTITLEMENT, ...paid('tx-1'), confirmed('tx-1'))

describe('entitlementMachine', () => {
  it('store success leaves access unchanged and the transaction pending until the backend confirms', () => {
    const pending = run(INITIAL_ENTITLEMENT, ...paid('tx-1'))

    expect(pending).toMatchObject({
      flow: 'confirming',
      pendingTransactionId: 'tx-1',
      access: { kind: 'none' },
    })

    const active = entitlementMachine(pending, confirmed('tx-1'))

    expect(active).toEqual({
      access: ACTIVE,
      flow: 'idle',
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
      lastError: null,
    })
  })

  it('a repeated backendConfirmed for a processed transaction is a no-op', () => {
    const restoring = entitlementMachine(subscribed, { type: 'restoreStarted' })

    expect(entitlementMachine(restoring, confirmed('tx-1'))).toBe(restoring)
    expect(
      entitlementMachine(restoring, { type: 'backendRejected', transactionId: 'tx-1', message: 'x' })
    ).toBe(restoring)
  })

  it('cancel and store failure leave existing access untouched', () => {
    const cancelled = run(subscribed, { type: 'purchaseStarted' }, { type: 'storeCancelled', message: 'x' })
    const failed = run(subscribed, { type: 'purchaseStarted' }, { type: 'storeFailed', message: 'x' })

    expect(cancelled).toMatchObject({ access: ACTIVE, flow: 'idle', lastError: { code: 'cancelled' } })
    expect(failed).toMatchObject({ access: ACTIVE, flow: 'idle', lastError: { code: 'failed' } })
    expect(cancelled.access).toBe(subscribed.access)
  })

  it('a backend rejection keeps existing access, clears the pending transaction and marks it processed', () => {
    const rejected = run(subscribed, ...paid('tx-2'), {
      type: 'backendRejected',
      transactionId: 'tx-2',
      message: 'unknown transaction',
    })

    expect(rejected).toMatchObject({
      access: ACTIVE,
      flow: 'idle',
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1', 'tx-2'],
      lastError: { code: 'rejected' },
    })
  })

  it('an unreachable backend keeps the transaction pending, and a later confirmation grants access', () => {
    const unreachable = run(INITIAL_ENTITLEMENT, ...paid('tx-1'), {
      type: 'backendUnreachable',
      transactionId: 'tx-1',
      message: 'offline',
    })

    expect(unreachable).toMatchObject({
      access: { kind: 'none' },
      flow: 'idle',
      pendingTransactionId: 'tx-1',
      processedTransactionIds: [],
      lastError: { code: 'unreachable' },
    })

    const retried = entitlementMachine(unreachable, { type: 'confirmationStarted' })
    expect(retried).toMatchObject({ flow: 'confirming', lastError: null })
    expect(entitlementMachine(retried, confirmed('tx-1'))).toMatchObject({
      access: ACTIVE,
      pendingTransactionId: null,
    })
  })

  it('starts one flow at a time: purchase and restore are ignored unless idle', () => {
    const purchasing = entitlementMachine(INITIAL_ENTITLEMENT, { type: 'purchaseStarted' })

    expect(entitlementMachine(purchasing, { type: 'purchaseStarted' })).toBe(purchasing)
    expect(entitlementMachine(purchasing, { type: 'restoreStarted' })).toBe(purchasing)
    expect(entitlementMachine(purchasing, { type: 'confirmationStarted' })).toBe(purchasing)
  })

  it('refuses a new purchase while a paid transaction waits for confirmation', () => {
    const waiting = run(INITIAL_ENTITLEMENT, ...paid('tx-1'), {
      type: 'backendUnreachable',
      transactionId: 'tx-1',
      message: 'offline',
    })

    expect(entitlementMachine(waiting, { type: 'purchaseStarted' })).toBe(waiting)
  })

  it('ignores events outside their flow', () => {
    expect(entitlementMachine(INITIAL_ENTITLEMENT, { type: 'storeSucceeded', transactionId: 'tx-1' })).toBe(
      INITIAL_ENTITLEMENT
    )
    expect(entitlementMachine(INITIAL_ENTITLEMENT, confirmed('tx-1'))).toBe(INITIAL_ENTITLEMENT)
    expect(entitlementMachine(INITIAL_ENTITLEMENT, { type: 'restoreFinished' })).toBe(INITIAL_ENTITLEMENT)
    expect(entitlementMachine(INITIAL_ENTITLEMENT, { type: 'confirmationStarted' })).toBe(INITIAL_ENTITLEMENT)
  })

  it('while confirming, answers about other transactions are ignored', () => {
    const pending = run(INITIAL_ENTITLEMENT, ...paid('tx-1'))

    expect(entitlementMachine(pending, confirmed('tx-other'))).toBe(pending)
  })

  it('a re-delivered store transaction that was already processed ends the purchase with nothing pending', () => {
    const redelivered = run(subscribed, ...paid('tx-1'))

    expect(redelivered).toMatchObject({
      flow: 'idle',
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
    })
  })

  it('restore confirms transactions through the backend and stays restoring until it finishes', () => {
    const restoring = run(INITIAL_ENTITLEMENT, { type: 'restoreStarted' }, confirmed('tx-1'))

    expect(restoring).toMatchObject({ flow: 'restoring', access: ACTIVE })
    expect(entitlementMachine(restoring, { type: 'restoreFinished' })).toMatchObject({
      flow: 'idle',
      lastError: null,
    })
  })

  it('restore that grants nothing reports nothing-to-restore; one that could not reach the backend says so', () => {
    const empty = run(INITIAL_ENTITLEMENT, { type: 'restoreStarted' }, { type: 'restoreFinished' })
    const unreachable = run(
      INITIAL_ENTITLEMENT,
      { type: 'restoreStarted' },
      { type: 'backendUnreachable', transactionId: 'tx-1', message: 'offline' },
      { type: 'restoreFinished' }
    )

    expect(empty).toMatchObject({ flow: 'idle', lastError: { code: 'nothing-to-restore' } })
    expect(unreachable).toMatchObject({
      flow: 'idle',
      pendingTransactionId: 'tx-1',
      lastError: { code: 'unreachable' },
    })
  })

  describe('accessSynced', () => {
    const NONE: Access = { kind: 'none' }
    const synced = (access: Access, expected: Access): EntitlementEvent => ({
      type: 'accessSynced',
      access,
      expected,
    })

    it('replaces the cached access with what the backend says: a downgrade when it says none', () => {
      const downgraded = entitlementMachine(subscribed, synced(NONE, ACTIVE))

      expect(downgraded).toEqual({ ...subscribed, access: NONE })
    })

    it('grants access the backend granted elsewhere, keeping a pending transaction for its own confirmation', () => {
      const waiting = run(INITIAL_ENTITLEMENT, ...paid('tx-1'), {
        type: 'backendUnreachable',
        transactionId: 'tx-1',
        message: 'offline',
      })

      expect(entitlementMachine(waiting, synced(ACTIVE, NONE))).toMatchObject({
        access: ACTIVE,
        pendingTransactionId: 'tx-1',
        processedTransactionIds: [],
      })
    })

    it('is ignored during a flow', () => {
      const purchasing = entitlementMachine(subscribed, { type: 'purchaseStarted' })
      const restoring = entitlementMachine(subscribed, { type: 'restoreStarted' })

      expect(entitlementMachine(purchasing, synced(NONE, ACTIVE))).toBe(purchasing)
      expect(entitlementMachine(restoring, synced(NONE, ACTIVE))).toBe(restoring)
    })

    it('drops an answer older than the cache: a confirmation landed after the backend was asked', () => {
      expect(entitlementMachine(subscribed, synced(NONE, NONE))).toBe(subscribed)
    })

    it('returns the same state when the backend agrees with the cache', () => {
      expect(entitlementMachine(subscribed, synced({ ...ACTIVE }, ACTIVE))).toBe(subscribed)
    })
  })

  it('reset clears access, pending and processed transactions', () => {
    const pending = run(subscribed, ...paid('tx-2'))

    expect(entitlementMachine(pending, { type: 'reset' })).toEqual(INITIAL_ENTITLEMENT)
  })
})
