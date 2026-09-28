import { useEffect, useEffectEvent } from 'react'

import { wasEnqueued } from '@/features/chat/lib/outbox-reducer'

import { useChatRuntime } from './chat-runtime-context'

/** Calls back each time the user writes a message (it was persisted and is shown as queued). */
export function useOnEnqueue(onEnqueue: () => void): void {
  const { outbox } = useChatRuntime()
  const handleEnqueue = useEffectEvent(onEnqueue)

  useEffect(
    () =>
      outbox.subscribe((now, before) => {
        if (wasEnqueued(before.items, now.items)) handleEnqueue()
      }),
    [outbox]
  )
}
