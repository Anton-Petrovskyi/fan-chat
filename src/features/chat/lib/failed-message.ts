import type { SendError } from '@/entities/message'
import { assertNever } from '@/shared/lib'

/** What the user can do about a failed send besides discarding it. */
export type FailedMessageAction = 'retry' | 'subscribe' | 'edit'

/**
 * Recoverable failures are the same request again (Retry). The others need something different:
 * paid access for `PAYMENT_REQUIRED`, other text for a too-long or rejected message. `recoverable`
 * comes from the table in `shared/api/errors.ts`; the code only picks the different action.
 */
export function getFailedMessageAction(error: Pick<SendError, 'code' | 'recoverable'>): FailedMessageAction {
  if (error.recoverable) return 'retry'
  switch (error.code) {
    case 'PAYMENT_REQUIRED':
      return 'subscribe'
    case 'MESSAGE_TOO_LONG':
    case 'CONTENT_REJECTED':
      return 'edit'
    case 'NETWORK':
    case 'RATE_LIMITED':
    case 'SERVER_ERROR':
      return 'retry'
    default:
      return assertNever(error.code)
  }
}
