import type { OutgoingMessage, ServerMessage, ThreadItem, ThreadMessage } from '@/entities/message'

/**
 * The rows of the conversation, oldest first: confirmed messages in server order, then the outbox
 * in the order it was written, with a day row before the first message of each calendar day.
 * An outbox item whose client id the server already confirmed is left out, so a message never shows
 * twice while the thread and the outbox are updated one after the other.
 */
export function buildThreadItems(
  messages: readonly ServerMessage[],
  outbox: readonly OutgoingMessage[]
): ThreadItem[] {
  const items: ThreadItem[] = []
  // Days only move forward (`YYYY-MM-DD` sorts as text). An outgoing message from a phone whose
  // clock is behind the server stays under the current day, and day keys stay unique list keys.
  let currentDay = ''
  const add = (message: ThreadMessage) => {
    const dayKey = toDayKey(message.createdAt)
    if (dayKey > currentDay) {
      currentDay = dayKey
      items.push({ kind: 'day', dayKey })
    }
    items.push({ kind: 'message', message })
  }

  const confirmedClientIds = new Set<string>()
  for (const message of messages) {
    if (message.clientId !== undefined) confirmedClientIds.add(message.clientId)
    add(message)
  }
  for (const item of outbox) {
    if (!confirmedClientIds.has(item.clientId)) add(item)
  }
  return items
}

/** Local calendar day of a timestamp, `YYYY-MM-DD`. */
export function toDayKey(timestamp: number): string {
  const date = new Date(timestamp)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
