import { MockFaultInjection } from '@/mocks/fault-injection'
import { settle } from '@/mocks/test-utils'
import { NetworkError } from '@/shared/api'
import { CONFIRMATION_DELAY_MS, MOCK_LATENCY_MS } from '@/shared/config'
import { CounterIdGenerator, systemClock, tryCatch } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { MockBillingBackend } from './mock-billing-backend'
import { ALL_ACCESS_PRODUCT, MockPurchaseStore } from './mock-purchase-store'

const START = new Date('2026-09-28T12:00:00Z')

/** Calling it again with the same storage is a restart of the backend (the store keeps its ids). */
function setup(storage = new MemoryStorage(), ids = new CounterIdGenerator('tx')) {
  const clock = systemClock
  const faults = new MockFaultInjection(storage)
  const store = new MockPurchaseStore({ storage, clock, ids, faults })
  const backend = new MockBillingBackend({ storage, clock, faults, transactions: store })
  const buy = async () => {
    const [error, transaction] = await settle(() => store.purchase(ALL_ACCESS_PRODUCT.id))
    if (error) throw error
    return transaction.transactionId
  }
  return { storage, faults, backend, buy }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(START)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('MockBillingBackend', () => {
  it('immediate: confirms a store transaction and grants access', async () => {
    const { backend, buy } = setup()
    const transactionId = await buy()

    const [error, access] = await settle(() => backend.confirmPurchase(transactionId))

    expect(error).toBeNull()
    expect(access).toEqual({ kind: 'active', productId: ALL_ACCESS_PRODUCT.id, grantedAt: Date.now() })
  })

  it('delayed: access stays none until the backend confirms, then the confirmation resolves', async () => {
    const { faults, backend, buy } = setup()
    await faults.set({ backendConfirmation: 'delayed' })
    const transactionId = await buy()
    let resolved = false

    const confirmation = tryCatch(() => backend.confirmPurchase(transactionId)).then((result) => {
      resolved = true
      return result
    })
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS + CONFIRMATION_DELAY_MS - 1)

    expect(resolved).toBe(false)
    expect(backend.readAccess()).toEqual({ kind: 'none' })

    await jest.advanceTimersByTimeAsync(1)
    const [error, access] = await confirmation

    expect(error).toBeNull()
    expect(access).toMatchObject({ kind: 'active', productId: ALL_ACCESS_PRODUCT.id })
    expect(backend.readAccess()).toEqual(access)
  })

  it('is idempotent per transaction: a repeated confirmation grants nothing new', async () => {
    const { backend, buy } = setup()
    const transactionId = await buy()
    const [, first] = await settle(() => backend.confirmPurchase(transactionId))

    jest.setSystemTime(START.getTime() + 60_000)
    const [, repeated] = await settle(() => backend.confirmPurchase(transactionId))

    expect(repeated).toEqual(first)
  })

  it('keeps a pending delayed confirmation across a backend restart', async () => {
    const storage = new MemoryStorage()
    const ids = new CounterIdGenerator('tx')
    const before = setup(storage, ids)
    await before.faults.set({ backendConfirmation: 'delayed' })
    const transactionId = await before.buy()
    void tryCatch(() => before.backend.confirmPurchase(transactionId))
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS)

    const after = setup(storage, ids)
    expect(after.backend.readAccess()).toEqual({ kind: 'none' })

    await jest.advanceTimersByTimeAsync(CONFIRMATION_DELAY_MS)
    const [, access] = await settle(() => after.backend.getAccess())
    expect(access).toMatchObject({ kind: 'active' })
  })

  it('fail: rejects with a recoverable SERVER_ERROR, records nothing, and a later try can succeed', async () => {
    const { faults, backend, buy } = setup()
    await faults.set({ backendConfirmation: 'fail' })
    const transactionId = await buy()

    const [failure] = await settle(() => backend.confirmPurchase(transactionId))
    expect(failure).toMatchObject({ code: 'SERVER_ERROR', recoverable: true })
    expect(backend.readAccess()).toEqual({ kind: 'none' })

    await faults.set({ backendConfirmation: 'immediate' })
    const [, access] = await settle(() => backend.confirmPurchase(transactionId))
    expect(access).toMatchObject({ kind: 'active' })
  })

  it('rejects a transaction the store does not know with PAYMENT_REQUIRED', async () => {
    const { backend } = setup()

    const [error] = await settle(() => backend.confirmPurchase('forged'))

    expect(error).toMatchObject({ code: 'PAYMENT_REQUIRED', recoverable: false })
  })

  it('offline: fails with NetworkError and does not confirm', async () => {
    const { faults, backend, buy } = setup()
    const transactionId = await buy()
    await faults.set({ offline: true })

    await expect(backend.confirmPurchase(transactionId)).rejects.toBeInstanceOf(NetworkError)
    expect(backend.readAccess()).toEqual({ kind: 'none' })
  })

  it('reset removes granted access', async () => {
    const { backend, buy } = setup()
    const transactionId = await buy()
    await settle(() => backend.confirmPurchase(transactionId))

    await backend.reset()

    expect(backend.readAccess()).toEqual({ kind: 'none' })
  })

  it('reset drops a delayed confirmation in flight: its answer is lost and no access is granted', async () => {
    const { backend, faults, buy } = setup()
    await faults.set({ backendConfirmation: 'delayed' })
    const transactionId = await buy()
    const inFlight = tryCatch(() => backend.confirmPurchase(transactionId))
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS + CONFIRMATION_DELAY_MS / 2)

    await backend.reset()
    await jest.runAllTimersAsync()

    expect((await inFlight)[0]).toBeInstanceOf(NetworkError)
    expect(backend.readAccess()).toEqual({ kind: 'none' })
  })
})
