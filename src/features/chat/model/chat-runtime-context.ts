import { createContext, use } from 'react'

import type { ChatRuntime } from './chat-runtime'

/** Provided once by bootstrap (`<ChatRuntimeContext value={runtime.chat}>`). */
export const ChatRuntimeContext = createContext<ChatRuntime | null>(null)

export function useChatRuntime(): ChatRuntime {
  const runtime = use(ChatRuntimeContext)
  if (!runtime) throw new Error('ChatRuntimeContext is missing: render inside AppProviders')
  return runtime
}
