import type { SendError } from '@/entities/message'
import { API_ERROR_RECOVERABLE, ApiError, NetworkError } from '@/shared/api'

/**
 * What the outbox keeps about a failed send, so the UI can explain it and pick the action.
 * `recoverable` always comes from the table in `shared/api/errors.ts`.
 */
export function toSendError(error: Error): SendError {
  if (error instanceof ApiError) {
    return { code: error.code, recoverable: error.recoverable, message: error.message }
  }
  if (error instanceof NetworkError) {
    return { code: 'NETWORK', recoverable: true, message: error.message }
  }
  // Not an API answer: a fault on our side. Retrying is safe because the server is idempotent.
  return { code: 'SERVER_ERROR', recoverable: API_ERROR_RECOVERABLE.SERVER_ERROR, message: error.message }
}
