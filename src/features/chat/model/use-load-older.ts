import { useStore } from 'zustand'

import { useChatRuntime } from './chat-runtime-context'
import type { ThreadState } from './thread-store'

export type LoadOlder = {
  /** For the list's `onStartReached`. Safe to call repeatedly: a call while loading joins it. */
  loadOlder(): Promise<void>
  isLoadingOlder: boolean
  hasMoreOlder: boolean
}

export function useLoadOlder(): LoadOlder {
  const { thread, pagination } = useChatRuntime()
  const isLoadingOlder = useStore(thread, selectIsLoadingOlder)
  const hasMoreOlder = useStore(thread, selectHasMoreOlder)
  return { loadOlder: pagination.loadOlder, isLoadingOlder, hasMoreOlder }
}

const selectIsLoadingOlder = (state: ThreadState) => state.isLoadingOlder
const selectHasMoreOlder = (state: ThreadState) => state.hasMoreOlder
