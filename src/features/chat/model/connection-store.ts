import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'

export type ConnectionState = {
  /** What the app knows about the network. While false nothing is sent; messages wait as queued. */
  online: boolean
  setOnline(online: boolean): void
}

export type ConnectionStore = StoreApi<ConnectionState>

/** Written only by the sync engine's `setOnline`; read by the engine, pagination and the banner. */
export function createConnectionStore(online: boolean): ConnectionStore {
  return createStore<ConnectionState>()((set) => ({
    online,
    setOnline: (next) => set({ online: next }),
  }))
}
