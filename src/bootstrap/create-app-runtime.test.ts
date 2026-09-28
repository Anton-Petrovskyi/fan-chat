import { ALL_ACCESS_PRODUCT } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import { FREE_MESSAGE_QUOTA, MOCK_LATENCY_MS } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { createAppRuntime, startAppRuntime } from './create-app-runtime'
import type { AppRuntime } from './create-app-runtime'

/** Called again with the same storage and ids, it is a relaunch. */
async function setup(storage = new MemoryStorage(), ids = new CounterIdGenerator('id')) {
  const runtime = createAppRuntime({ storage, clock: systemClock, ids })
  const stop = startAppRuntime(runtime)
  await idle()
  return { ...runtime, storage, ids, stop }
}

const idle = () => jest.runAllTimersAsync()

const accessOf = ({ paywall }: AppRuntime) => paywall.entitlement.getState().access.kind

/** A store purchase confirmed by the backend without this app knowing (another device, support). */
async function grantAccessElsewhere({ services }: AppRuntime) {
  const [, transaction] = await settle(() => services.purchaseStore.purchase(ALL_ACCESS_PRODUCT.id))
  await settle(() => services.billingBackend.confirmPurchase(transaction?.transactionId ?? ''))
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('createAppRuntime', () => {
  it('tells the engine when the simulated network goes off and on: messages wait, then go out', async () => {
    const { services, chat } = await setup()

    await services.faults.set({ offline: true })
    await chat.engine.send('Hello')
    await idle()
    const whileOffline = chat.outbox.getState().items.map((item) => item.status)
    await services.faults.set({ offline: false })
    await idle()

    expect(whileOffline).toEqual(['queued'])
    expect(chat.connection.getState().online).toBe(true)
    expect(chat.outbox.getState().items).toEqual([])
  })

  it('reads the client id policy from the legacyIdPerRetry flag on every attempt', async () => {
    const { services, chat } = await setup()
    const send = jest.spyOn(services.chatApi, 'send')

    const [, stable] = await chat.engine.send('stable')
    await idle()
    await services.faults.set({ legacyIdPerRetry: true })
    const [, legacy] = await chat.engine.send('legacy')
    await idle()

    const sentIds = send.mock.calls.map(([request]) => request.clientId)
    expect(sentIds[0]).toBe(stable?.clientId)
    expect(sentIds[1]).not.toBe(legacy?.clientId)
  })

  it('loads the products at launch', async () => {
    const { paywall } = await setup()

    expect(paywall.purchaseFlow.catalog.getState()).toEqual({
      status: 'ready',
      products: [ALL_ACCESS_PRODUCT],
    })
  })

  it('access becoming active refreshes the quota', async () => {
    const { chat, paywall } = await setup()
    for (let index = 1; index <= FREE_MESSAGE_QUOTA; index += 1) await chat.engine.send(`#${index}`)
    await idle()
    const used = chat.thread.getState().quota

    await settle(() => paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id))

    expect(used).toEqual({ kind: 'limited', limit: FREE_MESSAGE_QUOTA, remaining: 0 })
    expect(chat.thread.getState().quota).toEqual({ kind: 'unlimited' })
  })

  it('access becoming active sends the messages refused for the quota', async () => {
    const { chat, paywall } = await setup()
    for (let index = 1; index <= FREE_MESSAGE_QUOTA + 1; index += 1) await chat.engine.send(`#${index}`)
    await idle()
    const refused = chat.outbox.getState().items

    await settle(() => paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id))

    expect(refused).toMatchObject([{ status: 'failed', error: { code: 'PAYMENT_REQUIRED' } }])
    expect(chat.outbox.getState().items).toEqual([])
    expect(chat.thread.getState().messages.at(-1)?.text).toBe(`#${FREE_MESSAGE_QUOTA + 1}`)
  })

  it('re-reads access on reconnect: a grant made elsewhere arrives, and so does its removal with the quota', async () => {
    const app = await setup()
    await grantAccessElsewhere(app)
    const beforeReconnect = accessOf(app)

    await app.services.faults.set({ offline: true })
    await app.services.faults.set({ offline: false })
    await idle()
    const granted = { access: accessOf(app), quota: app.chat.thread.getState().quota }

    await settle(() => app.services.serverControls.reset())
    await app.services.faults.set({ offline: true })
    await app.services.faults.set({ offline: false })
    await idle()

    expect(beforeReconnect).toBe('none')
    expect(granted).toEqual({ access: 'active', quota: { kind: 'unlimited' } })
    expect(accessOf(app)).toBe('none')
    expect(app.chat.thread.getState().quota).toEqual({
      kind: 'limited',
      limit: FREE_MESSAGE_QUOTA,
      remaining: FREE_MESSAGE_QUOTA,
    })
  })

  it('re-reads access at launch: a cached grant the backend no longer has is dropped', async () => {
    const storage = new MemoryStorage()
    const cached = { kind: 'active', productId: ALL_ACCESS_PRODUCT.id, grantedAt: 1 }
    await storage.setItem(
      STORAGE_KEYS.clientEntitlement,
      JSON.stringify({ access: cached, pendingTransactionId: null, processedTransactionIds: [] })
    )

    const app = await setup(storage)

    expect(accessOf(app)).toBe('none')
  })

  it('a purchase still waiting for the backend when the app was killed is confirmed at the next launch', async () => {
    const before = await setup()
    await before.services.faults.set({ backendConfirmation: 'delayed' })
    void before.paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id)
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS * 2)
    const pending = before.paywall.entitlement.getState()
    before.stop()

    const after = await setup(before.storage, before.ids)

    expect(pending).toMatchObject({ flow: 'confirming', pendingTransactionId: 'id-1' })
    expect(after.paywall.entitlement.getState()).toMatchObject({
      flow: 'idle',
      access: { kind: 'active' },
      pendingTransactionId: null,
    })
  })
})
