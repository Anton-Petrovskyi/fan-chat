export type Result<T> = [Error, null] | [null, T]

/** Turns anything thrown into an `Error`, keeping the original value as `cause`. */
export function ensureError(value: unknown): Error {
  if (value instanceof Error) return value
  const message = typeof value === 'string' ? value : safeStringify(value)
  return new Error(message, { cause: value })
}

/** Runs async work and returns `[error, null]` or `[null, value]` instead of throwing. */
export async function tryCatch<T>(task: () => Promise<T>): Promise<Result<T>> {
  try {
    return [null, await task()]
  } catch (error) {
    return [ensureError(error), null]
  }
}

/** Sync twin of `tryCatch`. */
export function tryCatchSync<T>(task: () => T): Result<T> {
  try {
    return [null, task()]
  } catch (error) {
    return [ensureError(error), null]
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}
