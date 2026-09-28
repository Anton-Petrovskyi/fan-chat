import { ApiError, NetworkError } from '@/shared/api'

import { toSendError } from './send-error'

describe('toSendError', () => {
  it('keeps the API code and takes recoverable from the error table', () => {
    expect(toSendError(new ApiError('CONTENT_REJECTED', 'No'))).toEqual({
      code: 'CONTENT_REJECTED',
      recoverable: false,
      message: 'No',
    })
    expect(toSendError(new ApiError('RATE_LIMITED'))).toMatchObject({ recoverable: true })
  })

  it('marks a lost connection as NETWORK and recoverable', () => {
    expect(toSendError(new NetworkError('gone'))).toEqual({
      code: 'NETWORK',
      recoverable: true,
      message: 'gone',
    })
  })

  it('treats an unexpected error as a recoverable server error', () => {
    expect(toSendError(new TypeError('boom'))).toEqual({
      code: 'SERVER_ERROR',
      recoverable: true,
      message: 'boom',
    })
  })
})
