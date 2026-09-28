import { useMemo } from 'react'

import { useStore } from 'zustand'

import type { ThreadItem } from '@/entities/message'
import { buildThreadItems } from '@/features/chat/lib/thread-items'

import { useChatRuntime } from './chat-runtime-context'
import type { OutboxState } from './outbox-store'
import type { ThreadState } from './thread-store'

/** The rows of the conversation. Rebuilt only when the confirmed messages or the outbox change. */
export function useChatThread(): readonly ThreadItem[] {
  const { thread, outbox } = useChatRuntime()
  const messages = useStore(thread, selectMessages)
  const items = useStore(outbox, selectItems)
  return useMemo(() => buildThreadItems(messages, items), [messages, items])
}

const selectMessages = (state: ThreadState) => state.messages
const selectItems = (state: OutboxState) => state.items
