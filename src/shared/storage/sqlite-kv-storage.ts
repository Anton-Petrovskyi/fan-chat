import { SQLiteStorage } from 'expo-sqlite/kv-store'

import type { KeyValueStorage } from './key-value-storage'

const DEFAULT_DATABASE_NAME = 'fan-chat-kv.db'

/** On-device adapter over `expo-sqlite/kv-store`. Survives force-quit. */
export class SqliteKvStorage implements KeyValueStorage {
  private readonly store: SQLiteStorage

  constructor(databaseName = DEFAULT_DATABASE_NAME) {
    this.store = new SQLiteStorage(databaseName)
  }

  getItem(key: string): string | null {
    return this.store.getItemSync(key)
  }

  getAllKeys(): readonly string[] {
    return this.store.getAllKeysSync()
  }

  setItem(key: string, value: string): Promise<void> {
    return this.store.setItemAsync(key, value)
  }

  async removeItem(key: string): Promise<void> {
    await this.store.removeItemAsync(key)
  }
}
