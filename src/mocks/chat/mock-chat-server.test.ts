import { CREATOR, CURRENT_FAN_ID } from '@/entities/creator'
import { MockBillingBackend } from '@/mocks/billing/mock-billing-backend'
import { ALL_ACCESS_PRODUCT, MockPurchaseStore } from '@/mocks/billing/mock-purchase-store'
import { MockFaultInjection } from '@/mocks/fault-injection'
import { settle } from '@/mocks/test-utils'
import { ApiError, NetworkError } from '@/shared/api'
import type { ServerMessage } from '@/shared/api'
import {
  FREE_MESSAGE_QUOTA,
  HISTORY_SIZE,
  MAX_MESSAGE_LENGTH,
  MOCK_LATENCY_MS,
  PAGE_SIZE,
} from '@/shared/config'
import { CounterIdGenerator, systemClock, tryCatch } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { MockChatServer } from './mock-chat-server'

const START = new Date('2026-09-28T12:00:00Z')

/** One "disk" and one server over it. Calling it again with the same storage is an app restart. */
function setup(storage = new MemoryStorage()) {
  const clock = systemClock
  const faults = new MockFaultInjection(storage)
  const store = new MockPurchaseStore({ storage, clock, ids: new CounterIdGenerator('tx'), faults })
  const billing = new MockBillingBackend({ storage, clock, faults, transactions: store })
  const server = new MockChatServer({ storage, clock, faults, billing })
  const send = (clientId: string, text = `text of ${clientId}`) =>
    settle(() => server.send({ clientId, text }))
  const since = async (afterSeq = HISTORY_SIZE, limit = PAGE_SIZE) =>
    (await settle(() => server.fetchSince({ afterSeq, limit })))[1] ?? []
  const grantAccess = async () => {
    const [, transaction] = await settle(() => store.purchase(ALL_ACCESS_PRODUCT.id))
    if (transaction) await settle(() => billing.confirmPurchase(transaction.transactionId))
  }
  return { storage, faults, server, send, since, grantAccess }
}

/** A disk whose writes take a while, so a second request can arrive during the first one's write. */
class SlowStorage extends MemoryStorage {
  async setItem(key: string, value: string): Promise<void> {
    await systemClock.sleep(50)
    await super.setItem(key, value)
  }
}

const seqsOf = (messages: readonly ServerMessage[]) => messages.map((message) => message.seq)
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(START)
})

afterEach(() => {
  jest.useRealTimers()
})

describe('MockChatServer pagination', () => {
  it('serves the newest page first, oldest message first within the page', async () => {
    const { server } = setup()

    const [, page] = await settle(() => server.fetchPage({ limit: PAGE_SIZE }))

    expect(seqsOf(page ?? [])).toEqual(range(HISTORY_SIZE - PAGE_SIZE + 1, HISTORY_SIZE))
  })

  it('joins pages at the boundary between generated history and accepted messages', async () => {
    const { server } = setup()
    await settle(() => server.simulateIncoming(PAGE_SIZE))

    const [, newest] = await settle(() => server.fetchPage({ limit: PAGE_SIZE }))
    const [, older] = await settle(() => server.fetchPage({ beforeSeq: newest?.[0].seq, limit: PAGE_SIZE }))

    expect(seqsOf(newest ?? [])).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + PAGE_SIZE))
    expect(seqsOf(older ?? [])).toEqual(range(HISTORY_SIZE - PAGE_SIZE + 1, HISTORY_SIZE))
  })

  it('pages through the whole thread with no gap or overlap and ends with a short page', async () => {
    const { server, send } = setup()
    await send('a')
    await send('b')
    const limit = 1_000
    const seen: number[] = []
    let beforeSeq: number | undefined
    let lastPageSize = limit

    while (lastPageSize === limit) {
      const [, page] = await settle(() => server.fetchPage({ beforeSeq, limit }))
      const messages = page ?? []
      seen.unshift(...seqsOf(messages))
      lastPageSize = messages.length
      beforeSeq = messages[0]?.seq
    }

    expect(seen).toEqual(range(1, HISTORY_SIZE + 2))
    expect(lastPageSize).toBeLessThan(limit)
  })

  it('fetchSince returns only newer messages, oldest first', async () => {
    const { send, since } = setup()
    await send('a')
    await send('b')

    expect(seqsOf(await since(HISTORY_SIZE + 1))).toEqual([HISTORY_SIZE + 2])
    expect(await since(HISTORY_SIZE + 2)).toEqual([])
  })

  it('fetchSince returns at most limit messages, and the next call continues where the page ended', async () => {
    const { server, since } = setup()
    await settle(() => server.simulateIncoming(5))

    const first = await since(HISTORY_SIZE, 3)
    const second = await since(first[first.length - 1].seq, 3)

    expect(seqsOf(first)).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + 3))
    expect(seqsOf(second)).toEqual(range(HISTORY_SIZE + 4, HISTORY_SIZE + 5))
  })
})

describe('MockChatServer sending', () => {
  it('accepts a message with the next seq, the fan as author and the remaining quota', async () => {
    const { send } = setup()

    const [error, response] = await send('c1', 'Hello')

    expect(error).toBeNull()
    expect(response?.message).toMatchObject({
      seq: HISTORY_SIZE + 1,
      clientId: 'c1',
      authorId: CURRENT_FAN_ID,
      text: 'Hello',
    })
    expect(response?.quota).toEqual({
      kind: 'limited',
      limit: FREE_MESSAGE_QUOTA,
      remaining: FREE_MESSAGE_QUOTA - 1,
    })
  })

  it('send is idempotent by client id: a retry returns the first message with its original seq', async () => {
    const { send, since } = setup()
    const [, first] = await send('c1')
    await send('c2')

    const [error, retry] = await send('c1')

    expect(error).toBeNull()
    expect(retry?.message).toEqual(first?.message)
    expect(seqsOf(await since())).toEqual([HISTORY_SIZE + 1, HISTORY_SIZE + 2])
    expect(retry?.quota).toMatchObject({ remaining: FREE_MESSAGE_QUOTA - 2 })
  })

  it('treats a new client id as a new message even with the same text, which is why retries keep the id', async () => {
    const { send, since } = setup()

    await send('attempt-1', 'Same text')
    await send('attempt-2', 'Same text')

    expect((await since()).map((message) => message.text)).toEqual(['Same text', 'Same text'])
  })

  it('stores one message when two sends with the same client id arrive together', async () => {
    const { server, since } = setup(new SlowStorage())

    const both = Promise.all([
      server.send({ clientId: 'c1', text: 'x' }),
      server.send({ clientId: 'c1', text: 'x' }),
    ])
    await jest.runAllTimersAsync()
    const [first, second] = await both

    expect(second.message).toEqual(first.message)
    expect(await since()).toHaveLength(1)
  })

  it('handles concurrent sends one at a time, so none is lost while another is being written', async () => {
    const { server, since } = setup(new SlowStorage())

    const both = Promise.all([
      server.send({ clientId: 'c1', text: 'x' }),
      server.send({ clientId: 'c2', text: 'y' }),
    ])
    await jest.runAllTimersAsync()
    await both

    expect((await since()).map(({ seq, clientId }) => ({ seq, clientId }))).toEqual([
      { seq: HISTORY_SIZE + 1, clientId: 'c1' },
      { seq: HISTORY_SIZE + 2, clientId: 'c2' },
    ])
  })

  it('a dropped response still persists the message server side, and the retry returns it', async () => {
    const { storage, faults, send, since } = setup()
    await faults.set({ dropResponseOnNextSend: true })

    const [lost] = await send('c1')

    expect(lost).toBeInstanceOf(NetworkError)
    expect(faults.get().dropResponseOnNextSend).toBe(false)
    expect(seqsOf(await since())).toEqual([HISTORY_SIZE + 1])

    const restarted = setup(storage)
    const [error, retry] = await restarted.send('c1')

    expect(error).toBeNull()
    expect(retry?.message.seq).toBe(HISTORY_SIZE + 1)
    expect(await restarted.since()).toHaveLength(1)
  })

  it('a new server over the same storage still knows accepted client ids (app restart)', async () => {
    const storage = new MemoryStorage()
    const before = setup(storage)
    const [, accepted] = await before.send('c1')

    const after = setup(storage)
    const [, repeated] = await after.send('c1')

    expect(repeated?.message).toEqual(accepted?.message)
    expect(await after.since()).toEqual([accepted?.message])
  })

  it('loses the response, not the message, when the connection drops mid-request', async () => {
    const { server, faults, since } = setup()

    const result = tryCatch(() => server.send({ clientId: 'c1', text: 'x' }))
    await faults.set({ offline: true })
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS)
    const [error] = await result
    await faults.set({ offline: false })

    expect(error).toBeInstanceOf(NetworkError)
    expect(await since()).toHaveLength(1)
  })
})

describe('MockChatServer failures', () => {
  it('offline: every call fails at once with a recoverable NetworkError and nothing is stored', async () => {
    const { server, faults, since } = setup()
    await faults.set({ offline: true })

    // No timer is advanced: a call that waited for the latency would never settle here.
    await expect(server.send({ clientId: 'c1', text: 'x' })).rejects.toMatchObject({ recoverable: true })
    await expect(server.fetchPage({ limit: PAGE_SIZE })).rejects.toBeInstanceOf(NetworkError)
    await expect(server.fetchSince({ afterSeq: 0, limit: PAGE_SIZE })).rejects.toBeInstanceOf(NetworkError)
    await expect(server.fetchQuota()).rejects.toBeInstanceOf(NetworkError)

    await faults.set({ offline: false })
    expect(await since()).toEqual([])
  })

  it('rejects a text over 400 characters with MESSAGE_TOO_LONG and does not charge the quota', async () => {
    const { server, send } = setup()

    const [tooLong] = await send('long', 'x'.repeat(MAX_MESSAGE_LENGTH + 1))
    const [atLimit] = await send('limit', 'x'.repeat(MAX_MESSAGE_LENGTH))

    expect(tooLong).toMatchObject({ code: 'MESSAGE_TOO_LONG', recoverable: false })
    expect(atLimit).toBeNull()
    expect((await settle(() => server.fetchQuota()))[1]).toMatchObject({ remaining: FREE_MESSAGE_QUOTA - 1 })
  })

  it('fail next send gives SERVER_ERROR (recoverable) or CONTENT_REJECTED (not recoverable), once each', async () => {
    const { faults, send, since } = setup()

    await faults.set({ failNextSend: 'recoverable' })
    const [serverError] = await send('c1')
    await faults.set({ failNextSend: 'non-recoverable' })
    const [rejected] = await send('c2')
    const [afterwards] = await send('c3')

    expect(serverError).toMatchObject({ code: 'SERVER_ERROR', recoverable: true })
    expect(rejected).toMatchObject({ code: 'CONTENT_REJECTED', recoverable: false })
    expect(afterwards).toBeNull()
    expect(faults.get().failNextSend).toBeNull()
    expect((await since()).map((message) => message.clientId)).toEqual(['c3'])
  })
})

describe('MockChatServer quota', () => {
  it('counts the free quota down and rejects with PAYMENT_REQUIRED when it is used up', async () => {
    const { send } = setup()
    const remaining: number[] = []

    for (let index = 1; index <= FREE_MESSAGE_QUOTA; index += 1) {
      const [, response] = await send(`c${index}`)
      if (response?.quota.kind === 'limited') remaining.push(response.quota.remaining)
    }
    const [overQuota] = await send('one-too-many')

    expect(remaining).toEqual([4, 3, 2, 1, 0])
    expect(overQuota).toBeInstanceOf(ApiError)
    expect(overQuota).toMatchObject({ code: 'PAYMENT_REQUIRED', recoverable: false })
  })

  it('is unlimited once billing has granted access, so the refused message can then be sent', async () => {
    const { server, send, grantAccess } = setup()
    for (let index = 1; index <= FREE_MESSAGE_QUOTA; index += 1) await send(`c${index}`)
    const [refused] = await send('after-quota')

    await grantAccess()
    const [error, response] = await send('after-quota')

    expect(refused).toMatchObject({ code: 'PAYMENT_REQUIRED' })
    expect(error).toBeNull()
    expect(response?.quota).toEqual({ kind: 'unlimited' })
    expect((await settle(() => server.fetchQuota()))[1]).toEqual({ kind: 'unlimited' })
  })
})

describe('MockChatServer incoming messages', () => {
  it('pushes simulated creator messages to subscribers while online', async () => {
    const { server } = setup()
    const onIncoming = jest.fn()
    server.subscribe(onIncoming)

    await server.simulateIncoming(2)

    const pushed: ServerMessage[] = onIncoming.mock.calls[0][0]
    expect(seqsOf(pushed)).toEqual([HISTORY_SIZE + 1, HISTORY_SIZE + 2])
    expect(pushed.every((message) => message.authorId === CREATOR.id)).toBe(true)
  })

  it('does not push while offline; fetchSince recovers the four messages after reconnecting', async () => {
    const { server, faults, since } = setup()
    const onIncoming = jest.fn()
    server.subscribe(onIncoming)
    await faults.set({ offline: true })

    await server.simulateIncoming(4)
    await faults.set({ offline: false })

    expect(onIncoming).not.toHaveBeenCalled()
    expect(seqsOf(await since())).toEqual(range(HISTORY_SIZE + 1, HISTORY_SIZE + 4))
  })
})

describe('MockChatServer reset', () => {
  it('clears accepted messages, client ids and quota but keeps the seeded history', async () => {
    const { server, send, since } = setup()
    const [, before] = await settle(() => server.fetchPage({ limit: 3 }))
    await send('c1')
    await server.simulateIncoming(2)

    await server.reset()

    const [, after] = await settle(() => server.fetchPage({ limit: 3 }))
    const [, resent] = await send('c1')
    expect(after?.map(({ seq, text, authorId }) => ({ seq, text, authorId }))).toEqual(
      before?.map(({ seq, text, authorId }) => ({ seq, text, authorId }))
    )
    expect(resent?.message.seq).toBe(HISTORY_SIZE + 1)
    expect(resent?.quota).toMatchObject({ remaining: FREE_MESSAGE_QUOTA - 1 })
    expect(await since()).toHaveLength(1)
  })

  it('drops a send still in flight: it fails with NetworkError and the fresh server never stores it', async () => {
    const { server, since } = setup()
    const inFlight = tryCatch(() => server.send({ clientId: 'c1', text: 'sent before the reset' }))
    await jest.advanceTimersByTimeAsync(MOCK_LATENCY_MS / 2)

    await server.reset()
    await jest.runAllTimersAsync()

    expect((await inFlight)[0]).toBeInstanceOf(NetworkError)
    expect(await since()).toEqual([])
  })
})
