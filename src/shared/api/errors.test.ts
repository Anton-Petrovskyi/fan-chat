import { API_ERROR_RECOVERABLE, ApiError, NetworkError, PurchaseFailed, UserCancelled } from './errors'
import type { ApiErrorCode } from './errors'

describe('API errors', () => {
  it('marks only RATE_LIMITED and SERVER_ERROR as recoverable', () => {
    const recoverable = (Object.keys(API_ERROR_RECOVERABLE) as ApiErrorCode[]).filter(
      (code) => API_ERROR_RECOVERABLE[code]
    )

    expect(recoverable.sort()).toEqual(['RATE_LIMITED', 'SERVER_ERROR'])
  })

  it('ApiError takes recoverable from the table and stays an instance of its class', () => {
    const error = new ApiError('PAYMENT_REQUIRED')

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toBeInstanceOf(Error)
    expect(error).toMatchObject({ code: 'PAYMENT_REQUIRED', recoverable: false, name: 'ApiError' })
  })

  it('NetworkError is always recoverable: the request may or may not have reached the server', () => {
    expect(new NetworkError()).toMatchObject({ recoverable: true, name: 'NetworkError' })
  })

  it('keeps the store outcomes apart from each other', () => {
    expect(new UserCancelled()).not.toBeInstanceOf(PurchaseFailed)
    expect(new PurchaseFailed()).not.toBeInstanceOf(UserCancelled)
  })
})
