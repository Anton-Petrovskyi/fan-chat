import type { OutgoingMessage, SendError } from '@/entities/message'
import { assertNever } from '@/shared/lib'

export type OutboxAction =
  | { type: 'enqueued'; item: OutgoingMessage }
  | { type: 'sendStarted'; clientId: string }
  | { type: 'sendFailed'; clientId: string; error: SendError }
  /** The app went offline during the request: not a failure, the message waits again. */
  | { type: 'sendInterrupted'; clientId: string }
  | { type: 'retried'; clientId: string }
  /** A lost response (`NETWORK`) needs no user decision: it goes back to the queue on reconnect. */
  | { type: 'reconnected' }
  | { type: 'discarded'; clientId: string }
  /** The server has these client ids; their items are done, whatever state they were in. */
  | { type: 'confirmed'; clientIds: readonly string[] }

/**
 * The outbox is a list in the order the user wrote the messages. Every action returns the same
 * array when it changes nothing (unknown id, wrong state), so the store can skip the write.
 */
export function outboxReducer(
  items: readonly OutgoingMessage[],
  action: OutboxAction
): readonly OutgoingMessage[] {
  switch (action.type) {
    case 'enqueued':
      return items.some((item) => item.clientId === action.item.clientId) ? items : [...items, action.item]
    case 'sendStarted':
      return updateItem(items, action.clientId, (item) =>
        item.status === 'queued'
          ? { ...fieldsOf(item), attempts: item.attempts + 1, status: 'sending' }
          : item
      )
    case 'sendFailed':
      return updateItem(items, action.clientId, (item) =>
        item.status === 'sending' ? { ...fieldsOf(item), status: 'failed', error: action.error } : item
      )
    case 'sendInterrupted':
      return updateItem(items, action.clientId, (item) => (item.status === 'sending' ? toQueued(item) : item))
    case 'retried':
      return updateItem(items, action.clientId, (item) => (item.status === 'failed' ? toQueued(item) : item))
    case 'reconnected':
      return updateEvery(items, (item) =>
        item.status === 'failed' && item.error.code === 'NETWORK' ? toQueued(item) : item
      )
    case 'discarded':
      // A message in flight may still be stored by the server; it can be discarded once it failed.
      return items.some((item) => item.clientId === action.clientId && item.status !== 'sending')
        ? items.filter((item) => item.clientId !== action.clientId)
        : items
    case 'confirmed': {
      const done = new Set(action.clientIds)
      return items.some((item) => done.has(item.clientId))
        ? items.filter((item) => !done.has(item.clientId))
        : items
    }
    default:
      return assertNever(action)
  }
}

/**
 * The outbox as found after a restart. An item still marked `sending` was in flight when the app
 * died: the server may or may not have it, and resending with the same client id is safe either way.
 */
export function recoverAfterRestart(items: readonly OutgoingMessage[]): readonly OutgoingMessage[] {
  return updateEvery(items, (item) => (item.status === 'sending' ? toQueued(item) : item))
}

/** The oldest message waiting to be sent. Failed ones are skipped, so they block nothing behind them. */
export function nextToSend(items: readonly OutgoingMessage[]): OutgoingMessage | null {
  return items.find((item) => item.status === 'queued') ?? null
}

function fieldsOf({ clientId, text, createdAt, attempts }: OutgoingMessage) {
  return { clientId, text, createdAt, attempts }
}

function toQueued(item: OutgoingMessage): OutgoingMessage {
  return { ...fieldsOf(item), status: 'queued' }
}

function updateItem(
  items: readonly OutgoingMessage[],
  clientId: string,
  update: (item: OutgoingMessage) => OutgoingMessage
): readonly OutgoingMessage[] {
  const index = items.findIndex((item) => item.clientId === clientId)
  if (index === -1) return items
  const next = update(items[index])
  if (next === items[index]) return items
  return items.map((item, position) => (position === index ? next : item))
}

function updateEvery(
  items: readonly OutgoingMessage[],
  update: (item: OutgoingMessage) => OutgoingMessage
): readonly OutgoingMessage[] {
  const next = items.map(update)
  return next.every((item, index) => item === items[index]) ? items : next
}

/** True when the user just wrote a message: enqueueing appends an item the outbox did not have. */
export function wasEnqueued(before: readonly OutgoingMessage[], after: readonly OutgoingMessage[]): boolean {
  const newest = after.at(-1)
  return newest !== undefined && !before.some((item) => item.clientId === newest.clientId)
}
