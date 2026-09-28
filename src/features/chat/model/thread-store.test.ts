import type { ServerMessage } from '@/entities/message'
import { PAGE_SIZE } from '@/shared/config'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { createThreadStore } from './thread-store'

const message = (seq: number): ServerMessage => ({
  serverId: `srv-${seq}`,
  seq,
  authorId: 'creator',
  text: `#${seq}`,
  createdAt: seq,
})

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => message(from + index))

const seqsOf = (messages: readonly ServerMessage[]) => messages.map((item) => item.seq)

/** Calling it again with the same storage is an app restart. */
function setup(storage = new MemoryStorage()) {
  const thread = createThreadStore({ storage })
  return { storage, thread, state: () => thread.getState() }
}

describe('thread store', () => {
  it('takes lastSeq from the newest page on first load and knows whether older pages exist', async () => {
    const { state } = setup()

    await state().receiveNewestPage(range(951, 1_000), PAGE_SIZE)

    expect(state().lastSeq).toBe(1_000)
    expect(state().hasMoreOlder).toBe(true)
  })

  it('advances lastSeq only over a gap-free run of seqs', async () => {
    const { state } = setup()
    await state().receiveNewestPage(range(1, 10), PAGE_SIZE)

    await state().receive([message(12)])
    const withGap = state().lastSeq
    await state().receive([message(11)])

    expect(withGap).toBe(10)
    expect(state().lastSeq).toBe(12)
  })

  it('persists lastSeq and only the newest page; a new store hydrates them synchronously', async () => {
    const { storage, state } = setup()
    await state().receiveNewestPage(range(101, 150), PAGE_SIZE)
    await state().receiveOlderPage(range(51, 100), PAGE_SIZE)
    await state().receive([message(151)])

    const restarted = setup(storage)

    expect(seqsOf(state().messages)).toHaveLength(101)
    expect(restarted.state().lastSeq).toBe(151)
    expect(seqsOf(restarted.state().messages)).toEqual(seqsOf(range(102, 151)))
    expect(restarted.state().hasMoreOlder).toBe(true)
  })

  it('does not change the state for a repeated response', async () => {
    const { state } = setup()
    await state().receiveNewestPage(range(1, 5), PAGE_SIZE)
    const before = state()

    await state().receive(range(3, 5))

    expect(state()).toBe(before)
  })

  it('keeps the last quota the server gave, so a relaunch while offline shows the last count', async () => {
    const { storage, state } = setup()
    await state().receiveNewestPage(range(1, 10), PAGE_SIZE)

    await state().setQuota({ kind: 'limited', limit: 5, remaining: 2 })
    const restarted = setup(storage)

    expect(restarted.state().quota).toEqual({ kind: 'limited', limit: 5, remaining: 2 })
    expect(restarted.state().lastSeq).toBe(10)
  })

  it('reads a cache written before the quota was kept, with the quota not known yet', async () => {
    const storage = new MemoryStorage()
    await storage.setItem(STORAGE_KEYS.clientThread, JSON.stringify({ lastSeq: 1, messages: [message(1)] }))

    const { state } = setup(storage)

    expect(state()).toMatchObject({ lastSeq: 1, quota: null })
  })

  it('does not write the cache again for the same quota', async () => {
    const { storage, state } = setup()
    await state().setQuota({ kind: 'unlimited' })
    const setItem = jest.spyOn(storage, 'setItem')

    await state().setQuota({ kind: 'unlimited' })

    expect(setItem).not.toHaveBeenCalled()
  })

  it('starts empty when the cache is unreadable', async () => {
    const storage = new MemoryStorage()
    await storage.setItem(STORAGE_KEYS.clientThread, '{"lastSeq":"ten"}')

    const { state } = setup(storage)

    expect(state()).toMatchObject({ messages: [], lastSeq: 0, hasMoreOlder: false })
  })

  it('reset empties the conversation and its cache, so a relaunch also starts from a first load', async () => {
    const { storage, state } = setup()
    await state().receiveNewestPage(range(951, 1_000), PAGE_SIZE)
    await state().setQuota({ kind: 'unlimited' })

    await state().reset()

    const empty = { messages: [], lastSeq: 0, hasMoreOlder: false, isLoadingOlder: false, quota: null }
    expect(state()).toMatchObject(empty)
    expect(setup(storage).state()).toMatchObject(empty)
  })

  it('reset removes the cache after a write that was already on its way, not before it', async () => {
    const { storage, state } = setup()
    const receiving = state().receiveNewestPage(range(1, 10), PAGE_SIZE)

    await state().reset()
    await receiving

    expect(storage.getItem(STORAGE_KEYS.clientThread)).toBeNull()
  })
})
