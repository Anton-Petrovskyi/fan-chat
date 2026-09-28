import { ensureError, tryCatch, tryCatchSync } from './result'

describe('tryCatch', () => {
  it('returns [null, value] when the task resolves', async () => {
    const [error, value] = await tryCatch(async () => 42)

    expect(error).toBeNull()
    expect(value).toBe(42)
  })

  it('returns [error, null] when the task rejects', async () => {
    const failure = new Error('boom')

    const [error, value] = await tryCatch(async () => {
      throw failure
    })

    expect(error).toBe(failure)
    expect(value).toBeNull()
  })

  it('catches a synchronous throw before the promise exists', async () => {
    const [error] = await tryCatch(() => {
      throw new Error('sync throw')
    })

    expect(error?.message).toBe('sync throw')
  })

  it('keeps subclass fields so callers can read code and recoverable', async () => {
    class CodedError extends Error {
      readonly code = 'SERVER_ERROR'
    }

    const [error] = await tryCatch(async () => {
      throw new CodedError('server down')
    })

    expect(error).toBeInstanceOf(CodedError)
  })
})

describe('tryCatchSync', () => {
  it('returns the value or the error without throwing', () => {
    expect(tryCatchSync(() => 'ok')).toEqual([null, 'ok'])

    const [error, value] = tryCatchSync(() => JSON.parse('{not json'))
    expect(error).toBeInstanceOf(SyntaxError)
    expect(value).toBeNull()
  })
})

describe('ensureError', () => {
  it('returns Error instances unchanged', () => {
    const error = new TypeError('bad')

    expect(ensureError(error)).toBe(error)
  })

  it('wraps a thrown string and keeps it as cause', () => {
    const error = ensureError('offline')

    expect(error.message).toBe('offline')
    expect(error.cause).toBe('offline')
  })

  it('wraps a thrown object with a readable message', () => {
    const thrown = { code: 42 }

    const error = ensureError(thrown)

    expect(error.message).toBe('{"code":42}')
    expect(error.cause).toBe(thrown)
  })

  it('does not throw on values JSON cannot serialise', () => {
    const circular: Record<string, unknown> = {}
    circular.self = circular

    expect(ensureError(circular).message).toBe('[object Object]')
    expect(ensureError(undefined).message).toBe('undefined')
  })
})
