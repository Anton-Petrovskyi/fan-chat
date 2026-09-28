import type { SendError } from '@/entities/message'
import { MAX_MESSAGE_LENGTH } from '@/shared/config'

/**
 * Why a message was not sent, in words, per error code. Shared by the failed bubble and the
 * VoiceOver announcement so both say the same. Codes themselves are never shown.
 */
export const SEND_FAILURE_REASON = {
  NETWORK: 'The connection dropped before the server answered.',
  SERVER_ERROR: 'Something went wrong on our side.',
  RATE_LIMITED: 'Too many messages at once.',
  PAYMENT_REQUIRED: 'You have used your free messages.',
  MESSAGE_TOO_LONG: `It is longer than ${MAX_MESSAGE_LENGTH} characters.`,
  CONTENT_REJECTED: 'This message was not accepted.',
} as const satisfies Record<SendError['code'], string>
