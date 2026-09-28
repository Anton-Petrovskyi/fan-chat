import type { OutgoingMessage, SendError, ServerMessage } from '@/entities/message'
import type { NotificationHaptic } from '@/shared/lib'

/** A change in the outbox the user should hear or feel, not only see. */
export type SendFeedback =
  | { kind: 'sent' }
  | { kind: 'failed'; code: SendError['code']; recoverable: boolean; haptic: NotificationHaptic }

/**
 * Compares the outbox before and after one change. A message that just failed is announced with a
 * haptic (a warning when Retry will do, an error when something else is needed). A message that
 * left the outbox and is in the confirmed thread was sent; one that left without being there was
 * discarded or reset, which the user did themselves.
 */
export function getSendFeedback(
  before: readonly OutgoingMessage[],
  after: readonly OutgoingMessage[],
  confirmed: readonly ServerMessage[]
): SendFeedback[] {
  if (before === after) return []
  const previous = new Map(before.map((item) => [item.clientId, item]))
  const remaining = new Set(after.map((item) => item.clientId))
  const feedback: SendFeedback[] = []

  for (const item of after) {
    if (item.status !== 'failed' || previous.get(item.clientId)?.status === 'failed') continue
    const { code, recoverable } = item.error
    feedback.push({ kind: 'failed', code, recoverable, haptic: recoverable ? 'warning' : 'error' })
  }
  for (const item of before) {
    if (!remaining.has(item.clientId) && isConfirmed(confirmed, item.clientId))
      feedback.push({ kind: 'sent' })
  }
  return feedback
}

/** Scans from the newest: a message that was just confirmed is at the end. */
function isConfirmed(messages: readonly ServerMessage[], clientId: string): boolean {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].clientId === clientId) return true
  }
  return false
}
