import { useChatRuntime } from './chat-runtime-context'

export type MessageActions = {
  /** Puts a failed message back in the queue with the same client id and sends it when online. */
  retry(clientId: string): Promise<void>
  /** Removes a queued or failed message from the outbox. A message in flight can not be discarded. */
  discard(clientId: string): Promise<void>
}

export function useMessageActions(): MessageActions {
  const { engine } = useChatRuntime()
  return {
    retry: (clientId) => engine.retry(clientId),
    discard: (clientId) => engine.discard(clientId),
  }
}
