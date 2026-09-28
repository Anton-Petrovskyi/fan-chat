import { tryCatch } from '@/shared/lib'
import type { Result } from '@/shared/lib'

/**
 * Test helper, not app code. Runs a mock call to the end under Jest fake timers and returns
 * `[error, value]`. The handler is attached before time moves, so a rejection is never unhandled.
 */
export async function settle<T>(task: () => Promise<T>): Promise<Result<T>> {
  const result = tryCatch(task)
  await jest.runAllTimersAsync()
  return result
}
