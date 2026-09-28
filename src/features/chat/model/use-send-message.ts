import { useStore } from 'zustand'

import type { MessageQuota, OutgoingMessage } from '@/entities/message'
import type { Result } from '@/shared/lib'

import { useChatRuntime } from './chat-runtime-context'
import type { ThreadState } from './thread-store'

export type SendMessage = {
  /** Resolves once the message is persisted and shown as queued, or with the error when it is not. */
  send(text: string): Promise<Result<OutgoingMessage>>
  /** The server's allowance; `null` until it is known. */
  quota: MessageQuota | null
}

export function useSendMessage(): SendMessage {
  const { engine, thread } = useChatRuntime()
  const quota = useStore(thread, selectQuota)
  return { send: (text) => engine.send(text), quota }
}

const selectQuota = (state: ThreadState) => state.quota
