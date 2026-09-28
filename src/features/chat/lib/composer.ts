import type { MessageQuota } from '@/entities/message'

/** The composer's main button: send, or subscribe once the free messages are used up. */
export type ComposerAction = 'send' | 'subscribe'

/**
 * Subscribe replaces Send only when the server said nothing is left and there is no paid access.
 * With access the quota is about to be re-read as unlimited, so sending stays possible.
 */
export function getComposerAction(quota: MessageQuota | null, hasAccess: boolean): ComposerAction {
  return !hasAccess && quota?.kind === 'limited' && quota.remaining <= 0 ? 'subscribe' : 'send'
}

/** Whitespace alone is not a message; the engine trims the same way. */
export function canSendText(text: string): boolean {
  return text.trim().length > 0
}
