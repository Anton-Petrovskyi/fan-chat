import { useChatRuntime } from './chat-runtime-context'

export type MessageActions = {
  /** Puts a failed message back in the queue with the same client id and sends it when online. */
  retry(clientId: string): Promise<void>
  /** Removes a queued or failed message from the outbox. A message in flight can not be discarded. */
  discard(clientId: string): Promise<void>
  /** Takes a message refused for its text out of the outbox and puts the text in the composer. */
  edit(clientId: string): Promise<void>
}

export function useMessageActions(): MessageActions {
  const { engine, edits } = useChatRuntime()
  return {
    retry: (clientId) => engine.retry(clientId),
    discard: (clientId) => engine.discard(clientId),
    async edit(clientId) {
      const text = await engine.takeBack(clientId)
      if (text !== null) edits.emit(text)
    },
  }
}
