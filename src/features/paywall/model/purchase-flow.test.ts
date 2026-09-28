import { createEntitlementStore } from '@/entities/entitlement'
import { ALL_ACCESS_PRODUCT, createMockServices } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import type { BillingBackend } from '@/shared/api'
import { CONFIRMATION_DELAY_MS, MOCK_LATENCY_MS } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { PurchaseFlow } from './purchase-flow'

const PRODUCT_ID = ALL_ACCESS_PRODUCT.id
const NO_ACCESS = { kind: 'none' }
const ACTIVE = { kind: 'active', productId: PRODUCT_ID }

/** Calling it again with the same storage and ids is an app restart. */
function setup(storage = new MemoryStorage(), ids = new CounterIdGenerator('tx')) {
  const services = createMockServices({ storage, clock: systemClock, ids })
  const { purchaseStore, billingBackend, faults } = services
  const entitlement = createEntitlementStore({ storage })
  const flow = new PurchaseFlow({ purchaseStore, billingBackend, entitlement })
  const state = () => entitlement.getState()
  const storeTransactions = async () => (await settle(() => purchaseStore.restore()))[1]
  return { storage, services, faults, purchaseStore, entitlement, flow, state, storeTransactions }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('PurchaseFlow', () => {
  it('delayed confirmation: the store purchase succeeds, entitlement stays pending, becomes active only after the backend confirms; a repeated confirmation is a no-op', async () => {
    const { faults, flow, state } = setup()
    await faults.set({ backendConfirmation: 'delayed' })

    const purchase = flow.purchase(PRODUCT_ID)
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS)

    expect(state()).toMatchObject({ flow: 'confirming', pendingTransactionId: 'tx-1', access: NO_ACCESS })

    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS + CONFIRMATION_DELAY_MS - 1)
    expect(state()).toMatchObject({ flow: 'confirming', access: NO_ACCESS })

    await jest.advanceTimersByTimeAsync(1)
    await purchase
    const confirmed = state()

    expect(confirmed).toMatchObject({
      flow: 'idle',
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
      access: ACTIVE,
    })

    // Restore asks the backend about tx-1 again; the machine has already applied it.
    await settle(() => flow.restore())
    expect(state().access).toBe(confirmed.access)
    expect(state().processedTransactionIds).toEqual(['tx-1'])
  })

  it('cancel, store failure and an unreachable backend leave existing access untouched', async () => {
    const { faults, flow, state } = setup()
    await settle(() => flow.purchase(PRODUCT_ID))
    const { access } = state()

    await faults.set({ purchaseOutcome: 'cancel' })
    await settle(() => flow.purchase(PRODUCT_ID))
    expect(state()).toMatchObject({ flow: 'idle', lastError: { code: 'cancelled' } })
    expect(state().access).toBe(access)

    await faults.set({ purchaseOutcome: 'fail' })
    await settle(() => flow.purchase(PRODUCT_ID))
    expect(state()).toMatchObject({ flow: 'idle', lastError: { code: 'failed' } })
    expect(state().access).toBe(access)

    await faults.set({ purchaseOutcome: 'success', backendConfirmation: 'fail' })
    await settle(() => flow.purchase(PRODUCT_ID))
    expect(state()).toMatchObject({ pendingTransactionId: 'tx-2', lastError: { code: 'unreachable' } })
    expect(state().access).toBe(access)
  })

  it('two quick purchase calls start one flow and one store transaction', async () => {
    const { flow, state, storeTransactions } = setup()

    const first = flow.purchase(PRODUCT_ID)
    const second = flow.purchase(PRODUCT_ID)
    await settle(() => Promise.all([first, second]))

    expect(await storeTransactions()).toHaveLength(1)
    expect(state()).toMatchObject({ access: ACTIVE, processedTransactionIds: ['tx-1'] })
  })

  it('restore grants access only through the backend', async () => {
    const { faults, purchaseStore, flow, state } = setup()
    // Bought earlier (say before a reinstall): the store account has it, the backend never confirmed it.
    await settle(() => purchaseStore.purchase(PRODUCT_ID))

    await faults.set({ offline: true })
    await settle(() => flow.restore())
    expect(state()).toMatchObject({
      flow: 'idle',
      access: NO_ACCESS,
      pendingTransactionId: 'tx-1',
      lastError: { code: 'unreachable' },
    })

    await faults.set({ offline: false, backendConfirmation: 'delayed' })
    const restoring = flow.restore()
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS * 2)
    expect(state()).toMatchObject({ flow: 'restoring', access: NO_ACCESS })

    await settle(() => restoring)
    expect(state()).toMatchObject({
      flow: 'idle',
      access: ACTIVE,
      pendingTransactionId: null,
      lastError: null,
    })
  })

  it('restore with an empty store account reports nothing to restore', async () => {
    const { flow, state } = setup()

    await settle(() => flow.restore())

    expect(state()).toMatchObject({
      flow: 'idle',
      access: NO_ACCESS,
      lastError: { code: 'nothing-to-restore' },
    })
  })

  it('a failed confirmation keeps the transaction pending, blocks a second charge, and a later retry succeeds', async () => {
    const { faults, flow, state, storeTransactions } = setup()
    await faults.set({ backendConfirmation: 'fail' })

    await settle(() => flow.purchase(PRODUCT_ID))
    expect(state()).toMatchObject({
      access: NO_ACCESS,
      pendingTransactionId: 'tx-1',
      lastError: { code: 'unreachable' },
    })

    await settle(() => flow.purchase(PRODUCT_ID))
    expect(await storeTransactions()).toHaveLength(1)

    await faults.set({ backendConfirmation: 'immediate' })
    await settle(() => flow.resumePending())
    expect(state()).toMatchObject({
      access: ACTIVE,
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
      lastError: null,
    })
  })

  it('a restart with a pending transaction resumes and confirms it', async () => {
    const storage = new MemoryStorage()
    const ids = new CounterIdGenerator('tx')
    const before = setup(storage, ids)
    await before.faults.set({ backendConfirmation: 'delayed' })
    void before.flow.purchase(PRODUCT_ID)
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS * 2)
    expect(before.state().pendingTransactionId).toBe('tx-1')

    // The app is killed while the backend is still confirming.
    const after = setup(storage, ids)
    expect(after.state()).toMatchObject({ flow: 'idle', pendingTransactionId: 'tx-1', access: NO_ACCESS })

    await settle(() => after.flow.resumePending())
    expect(after.state()).toMatchObject({
      access: ACTIVE,
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
    })
  })

  it('a transaction the backend refuses is no longer pending, and existing access stays', async () => {
    const storage = new MemoryStorage()
    const cached = { kind: 'active', productId: PRODUCT_ID, grantedAt: 1 }
    await storage.setItem(
      STORAGE_KEYS.clientEntitlement,
      JSON.stringify({ access: cached, pendingTransactionId: 'forged', processedTransactionIds: [] })
    )
    const { flow, state } = setup(storage)

    await settle(() => flow.resumePending())

    expect(state()).toMatchObject({
      access: cached,
      pendingTransactionId: null,
      processedTransactionIds: ['forged'],
      lastError: { code: 'rejected' },
    })
  })

  it('reset during a purchase drops the late store answer; the transaction stays restorable', async () => {
    const { entitlement, flow, state } = setup()

    const purchase = flow.purchase(PRODUCT_ID)
    await entitlement.getState().dispatch({ type: 'reset' })
    await settle(() => purchase)
    expect(state()).toMatchObject({ flow: 'idle', access: NO_ACCESS, pendingTransactionId: null })

    await settle(() => flow.restore())
    expect(state()).toMatchObject({ access: ACTIVE, processedTransactionIds: ['tx-1'] })
  })

  describe('syncAccess', () => {
    it('the backend is the source of truth: access it no longer has is removed from the cache', async () => {
      const { services, flow, state } = setup()
      await settle(() => flow.purchase(PRODUCT_ID))
      expect(state().access).toMatchObject(ACTIVE)

      // Stands in for expiry or a refund: the server no longer grants access.
      await settle(() => services.serverControls.reset())
      await settle(() => flow.syncAccess())

      expect(state()).toMatchObject({ flow: 'idle', access: NO_ACCESS, processedTransactionIds: ['tx-1'] })
    })

    it('access granted outside this app reaches the cache', async () => {
      const { services, flow, state } = setup()
      const [, transaction] = await settle(() => services.purchaseStore.purchase(PRODUCT_ID))
      await settle(() => services.billingBackend.confirmPurchase(transaction?.transactionId ?? ''))

      await settle(() => flow.syncAccess())

      expect(state().access).toMatchObject(ACTIVE)
    })

    it('keeps the cached access when the backend is unreachable', async () => {
      const { faults, flow, state } = setup()
      await settle(() => flow.purchase(PRODUCT_ID))
      const { access } = state()

      await faults.set({ offline: true })
      await settle(() => flow.syncAccess())

      expect(state().access).toBe(access)
    })

    it('a purchase confirmed while a sync is out is not undone by the older answer', async () => {
      const { services, purchaseStore, entitlement, state } = setup()
      const { billingBackend } = services
      // Reads access at once (none), answers long after the purchase below is confirmed.
      const slowBackend: BillingBackend = {
        confirmPurchase: (transactionId) => billingBackend.confirmPurchase(transactionId),
        getAccess: async () => {
          const access = await billingBackend.getAccess()
          await systemClock.sleep(MOCK_LATENCY_MS * 10)
          return access
        },
      }
      const flow = new PurchaseFlow({ purchaseStore, billingBackend: slowBackend, entitlement })

      await settle(() => Promise.all([flow.syncAccess(), flow.purchase(PRODUCT_ID)]))

      expect(state()).toMatchObject({ flow: 'idle', access: ACTIVE })
    })
  })

  it('loads the product catalog with its display price', async () => {
    const { flow } = setup()

    const loading = flow.loadProducts()
    expect(flow.catalog.getState().status).toBe('loading')
    await settle(() => loading)

    expect(flow.catalog.getState()).toEqual({ status: 'ready', products: [ALL_ACCESS_PRODUCT] })
  })
})
