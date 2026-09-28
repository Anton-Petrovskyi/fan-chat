import { getDeliveryStatus, isOwnMessage, isServerMessage } from '@/entities/message'
import type { DeliveryStatus, SendError, ThreadMessage } from '@/entities/message'

import { formatTimeLabel } from './time-labels'

/**
 * What one bubble shows, as primitives only, so a memoized row re-renders only when something it
 * shows changed, and not when the list rebuilds its rows.
 */
export type MessageRowModel = {
  /** The outgoing message's client id, for Retry, Edit and Discard; `null` once confirmed. */
  clientId: string | null
  text: string
  isOwn: boolean
  status: DeliveryStatus
  /** The time it was written while queued; the server's time once confirmed. */
  timeLabel: string
  errorCode: SendError['code'] | null
  recoverable: boolean
  /** Written or received a moment ago: it enters with a motion instead of just being there. */
  isNew: boolean
}

/** A message this young when first drawn is new. Anything older was loaded, not just written. */
export const NEW_MESSAGE_WINDOW_MS = 2_000

export function toMessageRow(message: ThreadMessage, fanId: string, now: number): MessageRowModel {
  const outgoing = isServerMessage(message) ? null : message
  const error = outgoing?.status === 'failed' ? outgoing.error : null
  return {
    clientId: outgoing?.clientId ?? null,
    text: message.text,
    isOwn: isOwnMessage(message, fanId),
    status: getDeliveryStatus(message),
    timeLabel: formatTimeLabel(message.createdAt),
    errorCode: error?.code ?? null,
    recoverable: error?.recoverable ?? false,
    isNew: now - message.createdAt < NEW_MESSAGE_WINDOW_MS,
  }
}
