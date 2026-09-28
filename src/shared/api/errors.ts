export type ApiErrorCode =
  'MESSAGE_TOO_LONG' | 'CONTENT_REJECTED' | 'PAYMENT_REQUIRED' | 'RATE_LIMITED' | 'SERVER_ERROR'

/**
 * The only place that decides whether an API error is recoverable. Recoverable means the same
 * request can succeed later unchanged (Retry); otherwise the user has to do something different
 * (Edit, Subscribe).
 */
export const API_ERROR_RECOVERABLE: Readonly<Record<ApiErrorCode, boolean>> = {
  MESSAGE_TOO_LONG: false,
  CONTENT_REJECTED: false,
  PAYMENT_REQUIRED: false,
  RATE_LIMITED: true,
  SERVER_ERROR: true,
}

/** The server answered and refused the request. */
export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly recoverable: boolean

  constructor(code: ApiErrorCode, message: string = code) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.recoverable = API_ERROR_RECOVERABLE[code]
  }
}

/**
 * No answer: the request never left, or the response was lost. The server may or may not have
 * processed it, which is why every retry must reuse the same client id.
 */
export class NetworkError extends Error {
  readonly recoverable = true

  constructor(message = 'Network request failed') {
    super(message)
    this.name = 'NetworkError'
  }
}

/** The user closed the store's purchase sheet. Not a failure to report. */
export class UserCancelled extends Error {
  constructor(message = 'Purchase cancelled') {
    super(message)
    this.name = 'UserCancelled'
  }
}

/** The store could not complete the purchase. No money was taken. */
export class PurchaseFailed extends Error {
  constructor(message = 'Purchase failed') {
    super(message)
    this.name = 'PurchaseFailed'
  }
}
