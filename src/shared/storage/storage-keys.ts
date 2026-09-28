/**
 * Every storage key in one place. The client (app) and the mock server share one storage, but never
 * each other's keys: `client/` is what the phone keeps, `server/` is everything simulated outside
 * the app (fake backend, fake store account, fake network switches).
 * "Reset everything" removes both prefixes.
 */
export const CLIENT_KEY_PREFIX = 'client/'
export const SERVER_KEY_PREFIX = 'server/'

export const STORAGE_KEYS = {
  clientOutbox: `${CLIENT_KEY_PREFIX}outbox`,
  clientThread: `${CLIENT_KEY_PREFIX}thread`,
  clientEntitlement: `${CLIENT_KEY_PREFIX}entitlement`,
  serverChat: `${SERVER_KEY_PREFIX}chat`,
  serverBilling: `${SERVER_KEY_PREFIX}billing`,
  serverAppStore: `${SERVER_KEY_PREFIX}app-store`,
  serverFaults: `${SERVER_KEY_PREFIX}faults`,
} as const

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS]
