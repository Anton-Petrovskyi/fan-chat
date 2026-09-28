import { logger, tryCatchSync } from '@/shared/lib'

import type { KeyValueStorage } from './key-value-storage'

/**
 * Reads and validates a JSON value. Missing, unparsable or wrongly shaped data returns `null`, so a
 * corrupt entry starts fresh instead of crashing the app; the last two are logged.
 */
export function readJson<T>(
  storage: KeyValueStorage,
  key: string,
  isValid: (value: unknown) => value is T
): T | null {
  const raw = storage.getItem(key)
  if (raw === null) return null
  const [error, value] = tryCatchSync<unknown>(() => JSON.parse(raw))
  if (error) {
    logger.warn(`Ignoring unparsable data under ${key}`, error)
    return null
  }
  if (!isValid(value)) {
    logger.warn(`Ignoring data of an unexpected shape under ${key}`)
    return null
  }
  return value
}

export function writeJson(storage: KeyValueStorage, key: string, value: unknown): Promise<void> {
  return storage.setItem(key, JSON.stringify(value))
}
