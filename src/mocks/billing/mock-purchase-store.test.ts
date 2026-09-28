import { MockFaultInjection } from '@/mocks/fault-injection'
import { settle } from '@/mocks/test-utils'
import { PurchaseFailed, UserCancelled } from '@/shared/api'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { ALL_ACCESS_PRODUCT, MockPurchaseStore } from './mock-purchase-store'

function setup(storage = new MemoryStorage()) {
  const faults = new MockFaultInjection(storage)
  const store = new MockPurchaseStore({
    storage,
    clock: systemClock,
    ids: new CounterIdGenerator('tx'),
    faults,
  })
  const purchase = (productId = ALL_ACCESS_PRODUCT.id) => settle(() => store.purchase(productId))
  return { storage, faults, store, purchase }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('MockPurchaseStore', () => {
  it('offers one monthly subscription with a display price', async () => {
    const { store } = setup()

    const [, products] = await settle(() => store.getProducts())

    expect(products).toEqual([ALL_ACCESS_PRODUCT])
    expect(ALL_ACCESS_PRODUCT).toMatchObject({ displayPrice: '$9.99', period: 'month' })
  })

  it('success returns a transaction and records it in the store account', async () => {
    const { store, purchase } = setup()

    const [error, transaction] = await purchase()

    expect(error).toBeNull()
    expect(transaction).toEqual({
      transactionId: 'tx-1',
      productId: ALL_ACCESS_PRODUCT.id,
      purchasedAt: Date.now(),
    })
    expect(store.findTransaction('tx-1')).toEqual(transaction)
  })

  it('cancel rejects with UserCancelled and fail with PurchaseFailed; neither is recorded', async () => {
    const { faults, store, purchase } = setup()

    await faults.set({ purchaseOutcome: 'cancel' })
    const [cancelled] = await purchase()
    await faults.set({ purchaseOutcome: 'fail' })
    const [failed] = await purchase()

    expect(cancelled).toBeInstanceOf(UserCancelled)
    expect(failed).toBeInstanceOf(PurchaseFailed)
    expect((await settle(() => store.restore()))[1]).toEqual([])
  })

  it('restore returns earlier transactions after a restart', async () => {
    const storage = new MemoryStorage()
    const [, transaction] = await setup(storage).purchase()

    const restarted = setup(storage)
    const [, restored] = await settle(() => restarted.store.restore())

    expect(restored).toEqual([transaction])
  })

  it('rejects an unknown product with PurchaseFailed', async () => {
    const { purchase } = setup()

    const [error] = await purchase('no-such-product')

    expect(error).toBeInstanceOf(PurchaseFailed)
  })
})
