import { API_ERROR_RECOVERABLE } from '@/shared/api'

import { getFailedMessageAction } from './failed-message'

describe('getFailedMessageAction', () => {
  it.each([
    ['NETWORK', true, 'retry'],
    ['SERVER_ERROR', API_ERROR_RECOVERABLE.SERVER_ERROR, 'retry'],
    ['RATE_LIMITED', API_ERROR_RECOVERABLE.RATE_LIMITED, 'retry'],
    ['PAYMENT_REQUIRED', API_ERROR_RECOVERABLE.PAYMENT_REQUIRED, 'subscribe'],
    ['MESSAGE_TOO_LONG', API_ERROR_RECOVERABLE.MESSAGE_TOO_LONG, 'edit'],
    ['CONTENT_REJECTED', API_ERROR_RECOVERABLE.CONTENT_REJECTED, 'edit'],
  ] as const)('%s (recoverable: %s) offers %s', (code, recoverable, action) => {
    expect(getFailedMessageAction({ code, recoverable })).toBe(action)
  })

  it('offers Retry whenever the error table says the request can succeed unchanged', () => {
    expect(getFailedMessageAction({ code: 'CONTENT_REJECTED', recoverable: true })).toBe('retry')
  })
})
