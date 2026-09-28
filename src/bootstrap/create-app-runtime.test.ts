import { ALL_ACCESS_PRODUCT } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import { DEFAULT_FAULT_FLAGS } from '@/shared/api'
import { FREE_MESSAGE_QUOTA, HISTORY_SIZE, MOCK_LATENCY_MS, PAGE_SIZE } from '@/shared/config'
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

/** What the user and the status block can see, without timestamps: the history is anchored to launch or reset. */
function visibleState({ chat, paywall, services }: AppRuntime) {
  const { messages, lastSeq, hasMoreOlder, quota } = chat.thread.getState()
  const { access, flow, pendingTransactionId, processedTransactionIds, lastError } =
    paywall.entitlement.getState()
  return {
    messages: messages.map(({ seq, text, authorId, clientId }) => ({ seq, text, authorId, clientId })),
    lastSeq,
    hasMoreOlder,
    quota,
    outbox: chat.outbox.getState().items,
    online: chat.connection.getState().online,
    entitlement: { access, flow, pendingTransactionId, processedTransactionIds, lastError },
    faults: services.faults.get(),
  }
}

/** Removals fail while `failRemovals` is set, like a disk that refuses a delete. */
class FailingRemovalStorage extends MemoryStorage {
  failRemovals = false

  async removeItem(key: string): Promise<void> {
    if (this.failRemovals) throw new Error('Disk refused the removal')
    await super.removeItem(key)
  }
}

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
  it('"Load 100 older pages" pages the chat back through its history, for the performance runs', async () => {
    const { chat, devControls } = await setup()

    const [error, pages] = await settle(() => devControls.historyPreload.run(3))

    expect(error).toBeNull()
    expect(pages).toBe(3)
    expect(chat.thread.getState().messages).toHaveLength(4 * PAGE_SIZE)
    expect(devControls.historyPreload.store.getState()).toEqual({ status: 'done', pages: 3, target: 3 })
  })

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

describe('resetEverything', () => {
  it('returns to a first launch: newest history page, empty outbox, no access, full quota, default switches', async () => {
    const app = await setup()
    await app.chat.engine.send('sent before the reset')
    await idle()
    await settle(() => app.paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id))
    await app.services.faults.set({ offline: true, legacyIdPerRetry: true, purchaseOutcome: 'fail' })
    await app.chat.engine.send('still waiting at the reset')
    await idle()

    await settle(() => app.devControls.resetEverything())
    const firstLaunch = await setup()
    app.stop()
    const relaunched = await setup(app.storage, app.ids)

    expect(visibleState(app)).toMatchObject({
      lastSeq: HISTORY_SIZE,
      outbox: [],
      quota: { kind: 'limited', remaining: FREE_MESSAGE_QUOTA },
      entitlement: { access: { kind: 'none' }, processedTransactionIds: [] },
      faults: DEFAULT_FAULT_FLAGS,
    })
    expect(visibleState(app)).toEqual(visibleState(firstLaunch))
    expect(visibleState(relaunched)).toEqual(visibleState(firstLaunch))
  })

  it('keeps the store account, so Restore purchases brings access back afterwards', async () => {
    const app = await setup()
    await settle(() => app.paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id))
    const bought = accessOf(app)

    await settle(() => app.devControls.resetEverything())
    const afterReset = accessOf(app)
    await settle(() => app.paywall.purchaseFlow.restore())

    expect([bought, afterReset, accessOf(app)]).toEqual(['active', 'none', 'active'])
    expect(app.chat.thread.getState().quota).toEqual({ kind: 'unlimited' })
  })

  it('after "Clear store purchases", Restore reports nothing to restore', async () => {
    const app = await setup()
    await settle(() => app.paywall.purchaseFlow.purchase(ALL_ACCESS_PRODUCT.id))
    await settle(() => app.devControls.resetEverything())

    await app.devControls.serverControls.clearStoreAccount()
    await settle(() => app.paywall.purchaseFlow.restore())

    expect(app.paywall.entitlement.getState()).toMatchObject({
      access: { kind: 'none' },
      lastError: { code: 'nothing-to-restore' },
    })
  })

  it('a message in flight when the reset starts does not come back after it', async () => {
    const app = await setup()
    void app.chat.engine.send('in flight during the reset')
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS / 2)

    await settle(() => app.devControls.resetEverything())

    const texts = app.chat.thread.getState().messages.map((message) => message.text)
    expect(texts).not.toContain('in flight during the reset')
    expect(app.chat.outbox.getState().items).toEqual([])
    expect(app.chat.thread.getState().quota).toMatchObject({ remaining: FREE_MESSAGE_QUOTA })
  })

  it('when a step fails it reports the error, and the app starts again and keeps sending', async () => {
    const storage = new FailingRemovalStorage()
    const app = await setup(storage)
    storage.failRemovals = true

    const [error] = await settle(() => app.devControls.resetEverything())
    storage.failRemovals = false
    await app.chat.engine.send('after a failed reset')
    await idle()

    expect(error?.message).toBe('Disk refused the removal')
    expect(app.chat.thread.getState().messages.at(-1)?.text).toBe('after a failed reset')
  })
})
