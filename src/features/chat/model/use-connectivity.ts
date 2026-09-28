import { useStore } from 'zustand'

import { useChatRuntime } from './chat-runtime-context'
import type { ConnectionState } from './connection-store'

/** False while the app knows it is offline: the banner shows and messages wait as queued. */
export function useConnectivity(): boolean {
  const { connection } = useChatRuntime()
  return useStore(connection, selectOnline)
}

const selectOnline = (state: ConnectionState) => state.online
