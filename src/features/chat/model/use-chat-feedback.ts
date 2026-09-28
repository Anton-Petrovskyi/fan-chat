import { useEffect, useEffectEvent } from 'react'

import { getSendFeedback } from '@/features/chat/lib/send-feedback'
import type { SendFeedback } from '@/features/chat/lib/send-feedback'

import { useChatRuntime } from './chat-runtime-context'

/** What the user hears and feels about the conversation: sends, failures and the network. */
export type ChatFeedbackEvent = SendFeedback | { kind: 'offline' } | { kind: 'online' }

/** Calls back once per change worth announcing. Only changes: nothing is said at launch. */
export function useChatFeedback(onFeedback: (event: ChatFeedbackEvent) => void): void {
  const { outbox, thread, connection } = useChatRuntime()
  const handleFeedback = useEffectEvent(onFeedback)

  useEffect(() => {
    const stopOutbox = outbox.subscribe((now, before) => {
      const confirmed = thread.getState().messages
      for (const event of getSendFeedback(before.items, now.items, confirmed)) handleFeedback(event)
    })
    const stopConnection = connection.subscribe((now, before) => {
      if (now.online !== before.online) handleFeedback({ kind: now.online ? 'online' : 'offline' })
    })
    return () => {
      stopOutbox()
      stopConnection()
    }
  }, [outbox, thread, connection])
}
