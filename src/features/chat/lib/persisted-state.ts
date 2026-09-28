import type { OutgoingMessage, SendError, ServerMessage } from '@/entities/message'
import { API_ERROR_RECOVERABLE } from '@/shared/api'
import { isRecord } from '@/shared/lib'

/** What the thread store keeps under `STORAGE_KEYS.clientThread`: enough to draw the chat offline. */
export type ThreadCache = {
  lastSeq: number
  /** The newest confirmed messages, ascending seq. */
  messages: readonly ServerMessage[]
}

/** What the outbox store keeps under `STORAGE_KEYS.clientOutbox`. */
export type OutboxSnapshot = {
  items: readonly OutgoingMessage[]
}

const SEND_ERROR_CODES = new Set<string>([...Object.keys(API_ERROR_RECOVERABLE), 'NETWORK'])

export function isThreadCache(value: unknown): value is ThreadCache {
  return (
    isRecord(value) &&
    typeof value.lastSeq === 'number' &&
    Array.isArray(value.messages) &&
    value.messages.every(isServerMessage)
  )
}

export function isOutboxSnapshot(value: unknown): value is OutboxSnapshot {
  return isRecord(value) && Array.isArray(value.items) && value.items.every(isOutgoingMessage)
}

function isServerMessage(value: unknown): value is ServerMessage {
  return (
    isRecord(value) &&
    typeof value.serverId === 'string' &&
    typeof value.seq === 'number' &&
    typeof value.authorId === 'string' &&
    typeof value.text === 'string' &&
    typeof value.createdAt === 'number' &&
    (value.clientId === undefined || typeof value.clientId === 'string')
  )
}

function isOutgoingMessage(value: unknown): value is OutgoingMessage {
  if (
    !isRecord(value) ||
    typeof value.clientId !== 'string' ||
    typeof value.text !== 'string' ||
    typeof value.createdAt !== 'number' ||
    typeof value.attempts !== 'number'
  ) {
    return false
  }
  return (
    value.status === 'queued' ||
    value.status === 'sending' ||
    (value.status === 'failed' && isSendError(value.error))
  )
}

function isSendError(value: unknown): value is SendError {
  return (
    isRecord(value) &&
    typeof value.code === 'string' &&
    SEND_ERROR_CODES.has(value.code) &&
    typeof value.recoverable === 'boolean' &&
    typeof value.message === 'string'
  )
}
