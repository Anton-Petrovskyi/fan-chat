/**
 * String key-value storage port.
 * Reads are sync so stores hydrate at creation without an empty first frame.
 * Writes are async and must be awaited before state claims something is durable.
 */
export type KeyValueStorage = {
  getItem(key: string): string | null
  getAllKeys(): readonly string[]
  setItem(key: string, value: string): Promise<void>
  removeItem(key: string): Promise<void>
}
