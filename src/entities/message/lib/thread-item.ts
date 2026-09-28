import type { DeliveryStatus, ServerMessage, ThreadItem, ThreadMessage } from '@/entities/message/model/types'
import { assertNever } from '@/shared/lib'

export function isServerMessage(message: ThreadMessage): message is ServerMessage {
  return 'serverId' in message
}

/** Outgoing messages are always the fan's own; confirmed ones are own when the fan wrote them. */
export function isOwnMessage(message: ThreadMessage, fanId: string): boolean {
  return isServerMessage(message) ? message.authorId === fanId : true
}

export function getDeliveryStatus(message: ThreadMessage): DeliveryStatus {
  return isServerMessage(message) ? 'sent' : message.status
}

/**
 * List key of a thread row. A message sent from this client keeps its client id as key after the
 * server confirms it, so the bubble is updated in place instead of remounted.
 */
export function getThreadItemKey(item: ThreadItem): string {
  switch (item.kind) {
    case 'day':
      return `day:${item.dayKey}`
    case 'message': {
      const { message } = item
      const id = isServerMessage(message) ? (message.clientId ?? message.serverId) : message.clientId
      return `message:${id}`
    }
    default:
      return assertNever(item)
  }
}
