import { ApiError, NetworkError, PurchaseFailed, UserCancelled } from '@/shared/api'

import { confirmationFailureEvent, storeFailureEvent } from './failure-events'

describe('storeFailureEvent', () => {
  it.each([
    ['UserCancelled', 'storeCancelled', new UserCancelled()],
    ['PurchaseFailed', 'storeFailed', new PurchaseFailed()],
    ['an unexpected error', 'storeFailed', new Error('boom')],
  ])('%s becomes %s', (_, type, error) => {
    expect(storeFailureEvent(error)).toEqual({ type, message: error.message })
  })
})

describe('confirmationFailureEvent', () => {
  it.each([
    ['PAYMENT_REQUIRED (unknown transaction)', 'backendRejected', new ApiError('PAYMENT_REQUIRED')],
    ['SERVER_ERROR', 'backendUnreachable', new ApiError('SERVER_ERROR')],
    ['RATE_LIMITED', 'backendUnreachable', new ApiError('RATE_LIMITED')],
    ['NetworkError', 'backendUnreachable', new NetworkError()],
    ['an unexpected error', 'backendUnreachable', new Error('boom')],
  ])('%s becomes %s', (_, type, error) => {
    expect(confirmationFailureEvent('tx-1', error)).toEqual({
      type,
      transactionId: 'tx-1',
      message: error.message,
    })
  })
})
