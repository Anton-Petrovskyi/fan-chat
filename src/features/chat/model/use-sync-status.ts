import { useStore } from 'zustand'

import { useChatRuntime } from './chat-runtime-context'
import type { OutboxState } from './outbox-store'
import type { ThreadState } from './thread-store'

export type SyncStatus = {
  /** Outbox items not failed: queued or in flight. */
  waiting: number
  failed: number
  /** Highest seq with nothing missing below it; 0 before the first load. */
  lastSeq: number
  /** Confirmed messages held in the thread: the pages loaded so far plus what arrived since. */
  loaded: number
}

/** Counts for the developer tools' status block. Each value is a primitive, so it re-renders only on change. */
export function useSyncStatus(): SyncStatus {
  const { thread, outbox } = useChatRuntime()
  const waiting = useStore(outbox, selectWaiting)
  const failed = useStore(outbox, selectFailed)
  const lastSeq = useStore(thread, selectLastSeq)
  const loaded = useStore(thread, selectLoaded)
  return { waiting, failed, lastSeq, loaded }
}

const selectWaiting = (state: OutboxState) => state.items.filter((item) => item.status !== 'failed').length
const selectFailed = (state: OutboxState) => state.items.filter((item) => item.status === 'failed').length
const selectLastSeq = (state: ThreadState) => state.lastSeq
const selectLoaded = (state: ThreadState) => state.messages.length
