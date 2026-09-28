import { FREE_MESSAGE_QUOTA, HISTORY_SIZE, PAGE_SIZE } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage, SERVER_KEY_PREFIX } from '@/shared/storage'

import { ALL_ACCESS_PRODUCT } from './billing/mock-purchase-store'
import { createMockServices } from './create-mock-services'
import { settle } from './test-utils'

function setup(storage = new MemoryStorage()) {
  const services = createMockServices({ storage, clock: systemClock, ids: new CounterIdGenerator('tx') })
  const quota = async () => (await settle(() => services.chatApi.fetchQuota()))[1]
  const buyAndConfirm = async () => {
    const [, transaction] = await settle(() => services.purchaseStore.purchase(ALL_ACCESS_PRODUCT.id))
    if (transaction) await settle(() => services.billingBackend.confirmPurchase(transaction.transactionId))
  }
  return { storage, services, quota, buyAndConfirm }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('createMockServices', () => {
  it('connects the chat server to billing: a confirmed purchase lifts the quota', async () => {
    const { quota, buyAndConfirm } = setup()
    expect(await quota()).toMatchObject({ kind: 'limited', remaining: FREE_MESSAGE_QUOTA })

    await buyAndConfirm()

    expect(await quota()).toEqual({ kind: 'unlimited' })
  })

  it('server reset clears chat and billing but keeps the store account, so restore still finds the purchase', async () => {
    const { services, quota, buyAndConfirm } = setup()
    await buyAndConfirm()
    await settle(() => services.chatApi.send({ clientId: 'c1', text: 'hi' }))

    await services.serverControls.reset()

    const [, since] = await settle(() =>
      services.chatApi.fetchSince({ afterSeq: HISTORY_SIZE, limit: PAGE_SIZE })
    )
    const [, restored] = await settle(() => services.purchaseStore.restore())
    expect(since?.some((message) => message.clientId === 'c1')).toBe(false)
    expect(await quota()).toMatchObject({ kind: 'limited', remaining: FREE_MESSAGE_QUOTA })
    expect(restored).toHaveLength(1)
  })

  it('clearStoreAccount empties the store account without touching access already granted', async () => {
    const { services, quota, buyAndConfirm } = setup()
    await buyAndConfirm()

    await services.serverControls.clearStoreAccount()

    const [, restored] = await settle(() => services.purchaseStore.restore())
    expect(restored).toEqual([])
    expect(await quota()).toEqual({ kind: 'unlimited' })
  })

  it('writes only server/ keys, leaving the client/ keys to the app', async () => {
    const { storage, services, buyAndConfirm } = setup()
    await services.faults.set({ offline: false })
    await buyAndConfirm()
    await settle(() => services.chatApi.send({ clientId: 'c1', text: 'hi' }))

    expect(storage.getAllKeys().length).toBeGreaterThan(0)
    expect(storage.getAllKeys().every((key) => key.startsWith(SERVER_KEY_PREFIX))).toBe(true)
  })
})
