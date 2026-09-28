import type { ServerMessage } from '@/entities/message'
import { createMockServices } from '@/mocks'
import { HISTORY_SIZE, PAGE_SIZE } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { createConnectionStore } from './connection-store'
import { createPagination } from './pagination'
import { createThreadStore } from './thread-store'

const seqsOf = (messages: readonly ServerMessage[]) => messages.map((message) => message.seq)
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index)

async function setup() {
  const storage = new MemoryStorage()
  const { chatApi } = createMockServices({ storage, clock: systemClock, ids: new CounterIdGenerator('tx') })
  const thread = createThreadStore({ storage })
  const connection = createConnectionStore(true)
  const pagination = createPagination({ chatApi, thread, connection })
  const fetchPage = jest.spyOn(chatApi, 'fetchPage')
  const newest = chatApi.fetchPage({ limit: PAGE_SIZE })
  await jest.runAllTimersAsync()
  await thread.getState().receiveNewestPage(await newest, PAGE_SIZE)
  fetchPage.mockClear()
  return { thread, connection, pagination, fetchPage, state: () => thread.getState() }
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('pagination', () => {
  it('loads the page before the oldest message, joining it with no gap or overlap', async () => {
    const { pagination, state } = await setup()

    const loading = pagination.loadOlder()
    const whileLoading = state().isLoadingOlder
    await jest.runAllTimersAsync()
    await loading

    expect(whileLoading).toBe(true)
    expect(state().isLoadingOlder).toBe(false)
    expect(seqsOf(state().messages)).toEqual(range(HISTORY_SIZE - 2 * PAGE_SIZE + 1, HISTORY_SIZE))
  })

  it('two quick calls fetch one page', async () => {
    const { pagination, fetchPage } = await setup()

    const first = pagination.loadOlder()
    const second = pagination.loadOlder()
    await jest.runAllTimersAsync()

    expect(second).toBe(first)
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('stops asking once the server returns a short page', async () => {
    const { pagination, fetchPage, state } = await setup()
    fetchPage.mockResolvedValueOnce([])

    await pagination.loadOlder()
    await pagination.loadOlder()

    expect(state().hasMoreOlder).toBe(false)
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('loads several older pages one after another and reports each', async () => {
    const { pagination, fetchPage, state } = await setup()
    const onPage = jest.fn()

    const loading = pagination.loadOlderPages(3, onPage)
    await jest.runAllTimersAsync()

    expect(await loading).toBe(3)
    expect(onPage.mock.calls).toEqual([[1], [2], [3]])
    expect(fetchPage).toHaveBeenCalledTimes(3)
    expect(seqsOf(state().messages)).toEqual(range(HISTORY_SIZE - 4 * PAGE_SIZE + 1, HISTORY_SIZE))
  })

  it('stops loading pages at the start of the history', async () => {
    const { pagination, fetchPage, state } = await setup()
    fetchPage.mockResolvedValueOnce([])

    const loaded = await pagination.loadOlderPages(5)

    expect(loaded).toBe(0)
    expect(state().hasMoreOlder).toBe(false)
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('stops loading pages when a page does not arrive', async () => {
    const { pagination, fetchPage } = await setup()
    fetchPage.mockRejectedValueOnce(new Error('Network request failed'))

    const loaded = await pagination.loadOlderPages(5)

    expect(loaded).toBe(0)
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('does not try while offline, and a failed request leaves the list as it was', async () => {
    const { pagination, connection, fetchPage, state } = await setup()
    const before = state().messages

    connection.getState().setOnline(false)
    await pagination.loadOlder()
    connection.getState().setOnline(true)
    fetchPage.mockRejectedValueOnce(new Error('Network request failed'))
    await pagination.loadOlder()

    expect(fetchPage).toHaveBeenCalledTimes(1)
    expect(state().messages).toBe(before)
    expect(state().isLoadingOlder).toBe(false)
  })
})
