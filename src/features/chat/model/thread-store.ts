import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'

import type { MessageQuota, ServerMessage } from '@/entities/message'
import { advanceLastSeq } from '@/features/chat/lib/contiguous-seq'
import { mergeMessages } from '@/features/chat/lib/merge-messages'
import { isThreadCache } from '@/features/chat/lib/persisted-state'
import type { ThreadCache } from '@/features/chat/lib/persisted-state'
import { PAGE_SIZE } from '@/shared/config'
import { createSerialQueue, logger, tryCatch } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

export type ThreadState = {
  /** Confirmed messages, ascending seq, one per server id. Older pages are prepended as they load. */
  messages: readonly ServerMessage[]
  /** Highest seq with nothing missing below it, back to the first page loaded. 0 = never loaded. */
  lastSeq: number
  hasMoreOlder: boolean
  isLoadingOlder: boolean
  /**
   * From the last send or quota fetch, kept in the cache so a relaunch while offline still shows
   * the last count. `null` until the server has said once.
   */
  quota: MessageQuota | null
  /** First launch: the newest page. Its last seq becomes `lastSeq`. */
  receiveNewestPage(page: readonly ServerMessage[], limit: number): Promise<void>
  receiveOlderPage(page: readonly ServerMessage[], limit: number): Promise<void>
  /** Pushes, catch-up pages and send responses. */
  receive(messages: readonly ServerMessage[]): Promise<void>
  setLoadingOlder(isLoadingOlder: boolean): void
  /** Shown at once; resolves when the cache has it (a failed write is only logged). */
  setQuota(quota: MessageQuota): Promise<void>
  /**
   * "Reset everything": empty, as on a first launch, and the cache is removed. Rejects when the
   * cache could not be removed, so the caller can say the reset did not finish.
   */
  reset(): Promise<void>
}

export type ThreadStore = StoreApi<ThreadState>

export type ThreadStoreDeps = {
  storage: KeyValueStorage
}

/**
 * Confirmed messages and how far the client has caught up. Hydrates synchronously from the cached
 * newest page, so a relaunch while offline still draws the conversation. The cache is a copy of
 * what the server holds, so state is set first and the write follows; a failed write only costs a
 * refetch.
 */
export function createThreadStore({ storage }: ThreadStoreDeps): ThreadStore {
  const cached = readJson(storage, STORAGE_KEYS.clientThread, isThreadCache)
  const writes = createSerialQueue()
  let lastWritten: ThreadCache | null = cached

  return createStore<ThreadState>()((set, get) => {
    /** Writes `lastSeq`, the newest page and the quota when one changed. Writes land in call order. */
    const persist = async () => {
      const { lastSeq, messages, quota } = get()
      const next: ThreadCache = { lastSeq, messages: messages.slice(-PAGE_SIZE), quota }
      if (lastWritten && isSameCache(lastWritten, next)) return
      lastWritten = next
      const [error] = await tryCatch(() =>
        writes.run(() => writeJson(storage, STORAGE_KEYS.clientThread, next))
      )
      if (error) logger.warn('The conversation cache was not saved', error)
    }

    return {
      messages: cached?.messages ?? [],
      lastSeq: cached?.lastSeq ?? 0,
      // Only the newest page is cached; whether more exists is learned from the next older page.
      hasMoreOlder: (cached?.messages.length ?? 0) > 0,
      isLoadingOlder: false,
      quota: cached?.quota ?? null,

      async receiveNewestPage(page, limit) {
        set((state) => {
          const messages = mergeMessages(state.messages, page)
          const newest = page.length > 0 ? page[page.length - 1].seq : 0
          return {
            messages,
            lastSeq: advanceLastSeq(Math.max(state.lastSeq, newest), messages),
            hasMoreOlder: page.length >= limit,
          }
        })
        await persist()
      },

      async receiveOlderPage(page, limit) {
        set((state) => ({
          messages: mergeMessages(state.messages, page),
          hasMoreOlder: page.length >= limit,
          isLoadingOlder: false,
        }))
        await persist()
      },

      async receive(incoming) {
        set((state) => {
          const messages = mergeMessages(state.messages, incoming)
          if (messages === state.messages) return state
          return { messages, lastSeq: advanceLastSeq(state.lastSeq, messages) }
        })
        await persist()
      },

      setLoadingOlder: (isLoadingOlder) => set({ isLoadingOlder }),
      async setQuota(quota) {
        if (isSameQuota(get().quota, quota)) return
        set({ quota })
        await persist()
      },

      async reset() {
        lastWritten = null
        set({ messages: [], lastSeq: 0, hasMoreOlder: false, isLoadingOlder: false, quota: null })
        // Queued behind every cache write already on its way, so none of them lands after it.
        await writes.run(() => storage.removeItem(STORAGE_KEYS.clientThread))
      },
    }
  })
}

function isSameCache(a: ThreadCache, b: ThreadCache): boolean {
  return (
    a.lastSeq === b.lastSeq &&
    isSameQuota(a.quota ?? null, b.quota ?? null) &&
    a.messages.length === b.messages.length &&
    a.messages.every((message, index) => message === b.messages[index])
  )
}

function isSameQuota(a: MessageQuota | null, b: MessageQuota | null): boolean {
  if (a === null || b === null) return a === b
  if (a.kind === 'unlimited' || b.kind === 'unlimited') return a.kind === b.kind
  return a.limit === b.limit && a.remaining === b.remaining
}
