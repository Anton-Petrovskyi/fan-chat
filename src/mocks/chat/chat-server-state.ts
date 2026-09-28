import type { MessageQuota, ServerMessage } from '@/shared/api'
import { FREE_MESSAGE_QUOTA, HISTORY_SIZE } from '@/shared/config'
import { isRecord } from '@/shared/lib'

/**
 * What the mock chat server persists under `STORAGE_KEYS.serverChat`. The generated history is not
 * stored. Seqs are contiguous and nothing is ever deleted: `appended[i]` has seq
 * `HISTORY_SIZE + 1 + i`, so the length of `appended` is the persisted seq counter.
 */
export type ChatServerState = {
  historyEndsAt: number
  /** Everything after the history, in seq order: accepted fan messages and creator messages. */
  appended: readonly ServerMessage[]
  /** The idempotency index: client id → seq of the message accepted for it. */
  acceptedClientIds: Readonly<Record<string, number>>
  /** Fan messages accepted while the fan had no paid access. */
  freeMessagesUsed: number
}

type NewMessage = Omit<ServerMessage, 'serverId' | 'seq'>

export function createChatServerState(historyEndsAt: number): ChatServerState {
  return { historyEndsAt, appended: [], acceptedClientIds: {}, freeMessagesUsed: 0 }
}

export function serverIdFor(seq: number): string {
  return `srv-${seq}`
}

export function lastSeqOf(state: ChatServerState): number {
  return HISTORY_SIZE + state.appended.length
}

export function appendedAt(state: ChatServerState, seq: number): ServerMessage {
  const message = state.appended[seq - HISTORY_SIZE - 1]
  if (!message) throw new RangeError(`No message ${seq} after the history`)
  return message
}

export function findAccepted(state: ChatServerState, clientId: string): ServerMessage | null {
  if (!Object.hasOwn(state.acceptedClientIds, clientId)) return null
  return appendedAt(state, state.acceptedClientIds[clientId])
}

export function appendMessage(
  state: ChatServerState,
  draft: NewMessage
): { state: ChatServerState; message: ServerMessage } {
  const seq = lastSeqOf(state) + 1
  const message: ServerMessage = { ...draft, serverId: serverIdFor(seq), seq }
  return { state: { ...state, appended: [...state.appended, message] }, message }
}

/** Stores a fan message under its client id; it counts against the quota only without access. */
export function acceptFanMessage(
  state: ChatServerState,
  draft: NewMessage & { clientId: string },
  hasAccess: boolean
): { state: ChatServerState; message: ServerMessage } {
  const appended = appendMessage(state, draft)
  return {
    message: appended.message,
    state: {
      ...appended.state,
      acceptedClientIds: { ...state.acceptedClientIds, [draft.clientId]: appended.message.seq },
      freeMessagesUsed: state.freeMessagesUsed + (hasAccess ? 0 : 1),
    },
  }
}

export function appendCreatorMessages(
  state: ChatServerState,
  count: number,
  { authorId, createdAt, textFor }: { authorId: string; createdAt: number; textFor: (seq: number) => string }
): { state: ChatServerState; messages: ServerMessage[] } {
  let next = state
  const messages: ServerMessage[] = []
  for (let index = 0; index < count; index += 1) {
    const appended = appendMessage(next, { authorId, createdAt, text: textFor(lastSeqOf(next) + 1) })
    next = appended.state
    messages.push(appended.message)
  }
  return { state: next, messages }
}

export function quotaOf(state: ChatServerState, hasAccess: boolean): MessageQuota {
  if (hasAccess) return { kind: 'unlimited' }
  const remaining = Math.max(0, FREE_MESSAGE_QUOTA - state.freeMessagesUsed)
  return { kind: 'limited', limit: FREE_MESSAGE_QUOTA, remaining }
}

export function isChatServerState(value: unknown): value is ChatServerState {
  return (
    isRecord(value) &&
    typeof value.historyEndsAt === 'number' &&
    typeof value.freeMessagesUsed === 'number' &&
    Array.isArray(value.appended) &&
    value.appended.every(
      (message, index) => isStoredMessage(message) && message.seq === HISTORY_SIZE + 1 + index
    ) &&
    isRecord(value.acceptedClientIds) &&
    Object.values(value.acceptedClientIds).every((seq) => typeof seq === 'number')
  )
}

function isStoredMessage(value: unknown): value is ServerMessage {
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
