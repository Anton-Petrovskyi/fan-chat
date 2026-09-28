import { CURRENT_FAN_ID } from '@/entities/creator'
import { getDeliveryStatus, getThreadItemKey, isOwnMessage, isServerMessage } from '@/entities/message'
import type { ThreadMessage } from '@/entities/message'
import { legacyPerAttemptIdPolicy, stableClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import type { ClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import { buildThreadItems } from '@/features/chat/lib/thread-items'
import { ALL_ACCESS_PRODUCT, createMockServices } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import type { ChatApi } from '@/shared/api'
import { FREE_MESSAGE_QUOTA, HISTORY_SIZE, PAGE_SIZE } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { createChatRuntime } from './chat-runtime'
import type { ChatRuntime } from './chat-runtime'
import { createOutboxStore } from './outbox-store'

type SetupOptions = {
  storage?: MemoryStorage
  ids?: CounterIdGenerator
  policy?: ClientIdPolicy
  transport?: (api: ChatApi) => ChatApi
}

type App = ReturnType<typeof setup>

/** One app over one disk. Called again with the same storage and ids, it is a relaunch. */
function setup(options: SetupOptions = {}) {
  const { storage = new MemoryStorage(), ids = new CounterIdGenerator('msg') } = options
  const { policy = stableClientIdPolicy, transport = (api: ChatApi) => api } = options
  const services = createMockServices({ storage, clock: systemClock, ids })
  const chat = createChatRuntime({
    chatApi: transport(services.chatApi),
    storage,
    clock: systemClock,
    ids,
    getIdPolicy: () => policy,
    online: !services.faults.get().offline,
  })
  /** The simulated network and what the app learns about it, as bootstrap wires them. */
  const setOnline = async (online: boolean) => {
    await services.faults.set({ offline: !online })
    chat.engine.setOnline(online)
  }
  /** Resolves once the message is persisted and queued; sending continues in the background. */
  const send = async (text: string) => {
    const [error, item] = await chat.engine.send(text)
    if (error) throw error
    return item.clientId
  }
  const retry = (clientId: string) => settle(() => chat.engine.retry(clientId))
  return { storage, ids, services, chat, setOnline, send, retry }
}

/** Starts the app and lets the first load finish. */
async function launch(options?: SetupOptions) {
  const app = setup(options)
  app.chat.engine.start()
  await idle()
  return app
}

/** Force-quit and reopen: same disk (client and server keys), nothing kept in memory. */
function relaunch(app: App) {
  app.chat.engine.stop()
  return launch({ storage: app.storage, ids: app.ids })
}

/** Lets every request, delay and write finish. The engine keeps no timers of its own. */
const idle = () => jest.runAllTimersAsync()

/** The message rows the user sees, top to bottom. */
function visible(chat: ChatRuntime): ThreadMessage[] {
  const { messages } = chat.thread.getState()
  return buildThreadItems(messages, chat.outbox.getState().items).flatMap((item) =>
    item.kind === 'message' ? [item.message] : []
  )
}

/** The rows after the generated history: "creator", or the fan's text with its delivery status. */
function recent(chat: ChatRuntime): string[] {
  return visible(chat)
    .filter((message) => !isServerMessage(message) || message.seq > HISTORY_SIZE)
    .map((message) =>
      isOwnMessage(message, CURRENT_FAN_ID) ? `${message.text} · ${getDeliveryStatus(message)}` : 'creator'
    )
}

const copiesOf = (chat: ChatRuntime, text: string) =>
  visible(chat).filter((message) => message.text === text).length

const seqsOf = (messages: readonly ThreadMessage[]) =>
  messages.map((message) => (isServerMessage(message) ? message.seq : null))

const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

/** What the server stored after the generated history, read straight from the mock. */
async function serverTexts(app: App): Promise<string[]> {
  const params = { afterSeq: HISTORY_SIZE, limit: PAGE_SIZE }
  const [, messages] = await settle(() => app.services.chatApi.fetchSince(params))
  return (messages ?? []).map((message) => message.text)
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('SyncEngine: the duplicate after a lost response', () => {
  /** The server stores the message, the response never arrives, the user taps Retry. */
  async function lostResponseThenRetry(policy: ClientIdPolicy) {
    const app = await launch({ policy })
    await app.services.faults.set({ dropResponseOnNextSend: true })
    const clientId = await app.send('Hello')
    await idle()
    const afterLoss = recent(app.chat)
    await app.retry(clientId)
    await idle()
    return { app, afterLoss }
  }

  it('lost response then retry: legacy per-attempt id policy produces two copies (the bug)', async () => {
    const { app, afterLoss } = await lostResponseThenRetry(legacyPerAttemptIdPolicy)

    expect(afterLoss).toEqual(['Hello · failed'])
    expect(copiesOf(app.chat, 'Hello')).toBe(2)
    expect(await serverTexts(app)).toEqual(['Hello', 'Hello'])
  })

  it('lost response then retry: stable client id produces one copy (the fix)', async () => {
    const { app, afterLoss } = await lostResponseThenRetry(stableClientIdPolicy)

    expect(afterLoss).toEqual(['Hello · failed'])
    expect(recent(app.chat)).toEqual(['Hello · sent'])
    expect(app.chat.outbox.getState().items).toEqual([])
    expect(await serverTexts(app)).toEqual(['Hello'])
  })
})

describe('SyncEngine: offline and restart', () => {
  async function threeSentOffline() {
    const app = await launch()
    await app.setOnline(false)
    for (const text of ['one', 'two', 'three']) await app.send(text)
    return app
  }

  it('offline: three sends are shown immediately as queued and persisted', async () => {
    const app = await launch()
    await app.setOnline(false)

    for (const text of ['one', 'two', 'three']) await app.send(text)
    const shownAtOnce = recent(app.chat)
    const items = app.chat.outbox.getState().items
    await idle()

    expect(shownAtOnce).toEqual(['one · queued', 'two · queued', 'three · queued'])
    expect(app.chat.outbox.getState().items).toBe(items)
    const fromDisk = createOutboxStore({ storage: app.storage, ids: app.ids, clock: systemClock })
    expect(fromDisk.getState().items).toEqual(items)
  })

  it('restart: a new engine over the same storage still has three queued items in order', async () => {
    const app = await threeSentOffline()
    const before = app.chat.outbox.getState().items

    const relaunched = await relaunch(app)

    expect(relaunched.chat.connection.getState().online).toBe(false)
    expect(relaunched.chat.outbox.getState().items).toEqual(before)
    expect(recent(relaunched.chat)).toEqual(['one · queued', 'two · queued', 'three · queued'])
  })

  it('restart while offline: the cached conversation is shown with the queued items below it', async () => {
    const app = await threeSentOffline()

    const relaunched = await relaunch(app)
    const rows = visible(relaunched.chat)

    expect(rows).toHaveLength(PAGE_SIZE + 3)
    expect(seqsOf(rows.slice(0, PAGE_SIZE))).toEqual(range(HISTORY_SIZE - PAGE_SIZE + 1, HISTORY_SIZE))
    expect(recent(relaunched.chat)).toEqual(['one · queued', 'two · queued', 'three · queued'])
  })

  it('a message accepted before a restart is not sent twice after it', async () => {
    const app = await launch()
    await app.services.faults.set({ dropResponseOnNextSend: true })
    await app.send('Hello')
    await idle()
    app.chat.engine.stop()

    const relaunched = setup({ storage: app.storage, ids: app.ids })
    const send = jest.spyOn(relaunched.services.chatApi, 'send')
    relaunched.chat.engine.start()
    await idle()

    expect(send).not.toHaveBeenCalled()
    expect(recent(relaunched.chat)).toEqual(['Hello · sent'])
    expect(await serverTexts(relaunched)).toEqual(['Hello'])
  })
})

describe('SyncEngine: catching up', () => {
  it('first load with an empty cache asks for the newest page, not for everything since seq 0', async () => {
    const app = setup()
    const fetchPage = jest.spyOn(app.services.chatApi, 'fetchPage')
    const fetchSince = jest.spyOn(app.services.chatApi, 'fetchSince')

    app.chat.engine.start()
    await idle()

    expect(fetchPage).toHaveBeenCalledWith({ limit: PAGE_SIZE })
    expect(fetchSince).not.toHaveBeenCalled()
    expect(app.chat.thread.getState()).toMatchObject({ lastSeq: HISTORY_SIZE, hasMoreOlder: true })
    expect(app.chat.thread.getState().quota).toEqual({
      kind: 'limited',
      limit: FREE_MESSAGE_QUOTA,
      remaining: FREE_MESSAGE_QUOTA,
    })
  })

  it('reconnect: four incoming messages are recovered before pending sends flush; no duplicates', async () => {
    const app = await launch()
    await app.setOnline(false)
    for (const text of ['one', 'two', 'three']) await app.send(text)
    const relaunched = await relaunch(app)
    await relaunched.services.serverControls.simulateIncoming(4)
    let shownWhenFirstSendStarted: string[] = []
    relaunched.chat.outbox.subscribe((state) => {
      const started = state.items.some((item) => item.status === 'sending')
      if (started && shownWhenFirstSendStarted.length === 0)
        shownWhenFirstSendStarted = recent(relaunched.chat)
    })

    await relaunched.setOnline(true)
    await idle()

    expect(shownWhenFirstSendStarted.slice(0, 4)).toEqual(['creator', 'creator', 'creator', 'creator'])
    const rows = visible(relaunched.chat)
    expect(recent(relaunched.chat)).toEqual([
      ...['creator', 'creator', 'creator', 'creator'],
      ...['one · sent', 'two · sent', 'three · sent'],
    ])
    expect(seqsOf(rows.slice(-7))).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + 7))
    expect(new Set(rows.map((message) => getThreadItemKey({ kind: 'message', message }))).size).toBe(
      rows.length
    )
    expect(await serverTexts(relaunched)).toHaveLength(7)
  })

  it('catch-up after a long gap arrives page by page and leaves no hole', async () => {
    const app = await launch()
    await app.setOnline(false)
    const missed = 2 * PAGE_SIZE + 10
    await app.services.serverControls.simulateIncoming(missed)
    const fetchSince = jest.spyOn(app.services.chatApi, 'fetchSince')

    await app.setOnline(true)
    await idle()

    expect(fetchSince.mock.calls.map(([params]) => params)).toEqual([
      { afterSeq: HISTORY_SIZE, limit: PAGE_SIZE },
      { afterSeq: HISTORY_SIZE + PAGE_SIZE, limit: PAGE_SIZE },
      { afterSeq: HISTORY_SIZE + 2 * PAGE_SIZE, limit: PAGE_SIZE },
    ])
    expect(app.chat.thread.getState().lastSeq).toBe(HISTORY_SIZE + missed)
    expect(seqsOf(visible(app.chat))).toEqual(range(HISTORY_SIZE - PAGE_SIZE + 1, HISTORY_SIZE + missed))
  })

  it('a pushed message that leaves a gap triggers a catch-up, which also settles a lost response', async () => {
    const app = await launch()
    await app.services.faults.set({ dropResponseOnNextSend: true })
    await app.send('Hello')
    await idle()

    await app.services.serverControls.simulateIncoming(1)
    await idle()

    expect(recent(app.chat)).toEqual(['Hello · sent', 'creator'])
    expect(app.chat.outbox.getState().items).toEqual([])
    expect(app.chat.thread.getState().lastSeq).toBe(HISTORY_SIZE + 2)
  })

  it('repeated server responses do not add copies or reorder the thread', async () => {
    // Every push arrives twice and every send goes out twice with the same client id.
    const repeating = (api: ChatApi): ChatApi => ({
      fetchPage: (params) => api.fetchPage(params),
      fetchSince: (params) => api.fetchSince(params),
      fetchQuota: () => api.fetchQuota(),
      send: async (request) => {
        await api.send(request)
        return api.send(request)
      },
      subscribe: (listener) =>
        api.subscribe((messages) => {
          listener(messages)
          listener(messages)
        }),
    })
    const app = await launch({ transport: repeating })
    let threadChanges = 0
    app.chat.thread.subscribe((state, previous) => {
      if (state.messages !== previous.messages) threadChanges += 1
    })

    await app.send('Hello')
    await app.services.serverControls.simulateIncoming(2)
    await idle()

    expect(recent(app.chat)).toEqual(['creator', 'creator', 'Hello · sent'])
    expect(seqsOf(visible(app.chat).slice(-3))).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + 3))
    expect(threadChanges).toBe(2)
    expect(await serverTexts(app)).toHaveLength(3)
  })
})

describe('SyncEngine: failures and order', () => {
  it('recoverable failure keeps text and allows retry; non-recoverable failure carries the error', async () => {
    const app = await launch()
    await app.services.faults.set({ failNextSend: 'recoverable' })
    const first = await app.send('first')
    await idle()
    const recoverable = app.chat.outbox.getState().items

    await app.retry(first)
    await app.services.faults.set({ failNextSend: 'non-recoverable' })
    await app.send('second')
    await idle()

    expect(recoverable).toMatchObject([
      { text: 'first', status: 'failed', error: { code: 'SERVER_ERROR', recoverable: true } },
    ])
    expect(recent(app.chat)).toEqual(['first · sent', 'second · failed'])
    expect(app.chat.outbox.getState().items).toMatchObject([
      { text: 'second', status: 'failed', error: { code: 'CONTENT_REJECTED', recoverable: false } },
    ])
  })

  it('a send beyond the free quota fails with PAYMENT_REQUIRED and keeps its text', async () => {
    const app = await launch()

    for (let index = 1; index <= FREE_MESSAGE_QUOTA + 1; index += 1) await app.send(`#${index}`)
    await idle()

    expect(app.chat.thread.getState().quota).toEqual({
      kind: 'limited',
      limit: FREE_MESSAGE_QUOTA,
      remaining: 0,
    })
    expect(app.chat.outbox.getState().items).toMatchObject([
      { text: `#${FREE_MESSAGE_QUOTA + 1}`, status: 'failed', error: { code: 'PAYMENT_REQUIRED' } },
    ])
  })

  it('retryFailedWith(PAYMENT_REQUIRED) sends the messages refused for quota once access is active, and only those', async () => {
    const app = await launch()
    await app.services.faults.set({ failNextSend: 'non-recoverable' })
    await app.send('refused')
    for (let index = 1; index <= FREE_MESSAGE_QUOTA + 1; index += 1) await app.send(`#${index}`)
    await idle()
    const [, transaction] = await settle(() => app.services.purchaseStore.purchase(ALL_ACCESS_PRODUCT.id))
    await settle(() => app.services.billingBackend.confirmPurchase(transaction?.transactionId ?? ''))

    await settle(() => app.chat.engine.retryFailedWith('PAYMENT_REQUIRED'))

    const sent = range(1, FREE_MESSAGE_QUOTA + 1).map((index) => `#${index} · sent`)
    expect(recent(app.chat)).toEqual([...sent, 'refused · failed'])
    expect(app.chat.thread.getState().quota).toEqual({ kind: 'unlimited' })
  })

  describe('with three queued offline and the first refused on reconnect', () => {
    async function firstOfThreeFails() {
      const app = await launch()
      await app.setOnline(false)
      const first = await app.send('A')
      await app.send('B')
      await app.send('C')
      await app.services.faults.set({ failNextSend: 'recoverable' })
      await app.setOnline(true)
      await idle()
      return { app, first }
    }

    it('a failed message does not block the messages queued after it', async () => {
      const { app } = await firstOfThreeFails()

      expect(recent(app.chat)).toEqual(['B · sent', 'C · sent', 'A · failed'])
    })

    it('server seq wins over local order once confirmed', async () => {
      const { app, first } = await firstOfThreeFails()

      await app.retry(first)

      expect(recent(app.chat)).toEqual(['B · sent', 'C · sent', 'A · sent'])
      expect(seqsOf(visible(app.chat).slice(-3))).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + 3))
    })
  })

  it('going offline during a send puts the message back in the queue instead of failing it', async () => {
    const app = await launch()
    await app.send('Hello')
    await jest.advanceTimersByTimeAsync(100)

    await app.setOnline(false)
    await idle()
    const whileOffline = recent(app.chat)
    await app.setOnline(true)
    await idle()

    expect(whileOffline).toEqual(['Hello · queued'])
    expect(recent(app.chat)).toEqual(['Hello · sent'])
    expect(await serverTexts(app)).toEqual(['Hello'])
  })

  it('discard removes a failed message and keeps the others', async () => {
    const app = await launch()
    await app.services.faults.set({ failNextSend: 'non-recoverable' })
    const refused = await app.send('refused')
    await app.send('fine')
    await idle()

    await app.chat.engine.discard(refused)

    expect(recent(app.chat)).toEqual(['fine · sent'])
  })

  it('edit takes a refused message out of the outbox and gives its text back for the composer', async () => {
    const app = await launch()
    await app.services.faults.set({ failNextSend: 'non-recoverable' })
    const refused = await app.send('refused')
    await idle()

    const text = await app.chat.engine.takeBack(refused)
    const again = await app.chat.engine.takeBack(refused)

    expect(text).toBe('refused')
    expect(again).toBeNull()
    expect(app.chat.outbox.getState().items).toEqual([])
  })
})
