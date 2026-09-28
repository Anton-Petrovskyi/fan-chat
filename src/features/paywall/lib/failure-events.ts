import type { EntitlementEvent } from '@/entities/entitlement'
import { ApiError, UserCancelled } from '@/shared/api'

/** A store step that threw: the user closing the store sheet is a cancel, anything else a failure. */
export function storeFailureEvent(error: Error): EntitlementEvent {
  if (error instanceof UserCancelled) return { type: 'storeCancelled', message: error.message }
  return { type: 'storeFailed', message: error.message }
}

/**
 * A confirmation that threw. Only a definite refusal (a non-recoverable `ApiError`) ends the
 * transaction. Anything else may succeed later, and the store already took the money, so the
 * transaction stays pending for "Try again".
 */
export function confirmationFailureEvent(transactionId: string, error: Error): EntitlementEvent {
  if (error instanceof ApiError && !error.recoverable) {
    return { type: 'backendRejected', transactionId, message: error.message }
  }
  return { type: 'backendUnreachable', transactionId, message: error.message }
}
