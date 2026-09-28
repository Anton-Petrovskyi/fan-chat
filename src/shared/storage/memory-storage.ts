import type { KeyValueStorage } from './key-value-storage'

/**
 * In-memory adapter for tests. Share one instance between two engines to simulate an app restart
 * over the same disk.
 */
export class MemoryStorage implements KeyValueStorage {
  private readonly entries = new Map<string, string>()

  getItem(key: string): string | null {
    return this.entries.get(key) ?? null
  }

  getAllKeys(): readonly string[] {
    return [...this.entries.keys()]
  }

  async setItem(key: string, value: string): Promise<void> {
    this.entries.set(key, value)
  }

  async removeItem(key: string): Promise<void> {
    this.entries.delete(key)
  }
}
