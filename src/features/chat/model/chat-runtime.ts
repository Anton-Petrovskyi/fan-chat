import type { ClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import type { ChatApi } from '@/shared/api'
import { createEmitter } from '@/shared/lib'
import type { Clock, Emitter, IdGenerator } from '@/shared/lib'
import type { KeyValueStorage } from '@/shared/storage'

import { createConnectionStore } from './connection-store'
import type { ConnectionStore } from './connection-store'
import { createOutboxStore } from './outbox-store'
import type { OutboxStore } from './outbox-store'
import { createPagination } from './pagination'
import type { Pagination } from './pagination'
import { SyncEngine } from './sync-engine'
import { createThreadStore } from './thread-store'
import type { ThreadStore } from './thread-store'

export type ChatRuntimeDeps = {
  chatApi: ChatApi
  storage: KeyValueStorage
  clock: Clock
  ids: IdGenerator
  getIdPolicy: () => ClientIdPolicy
  /** Whether the network is up when the app starts. */
  online: boolean
}

/** Everything the chat runs on. Hooks read it from `ChatRuntimeContext`. */
export type ChatRuntime = {
  thread: ThreadStore
  outbox: OutboxStore
  connection: ConnectionStore
  engine: SyncEngine
  pagination: Pagination
  /** Text taken back from a failed message ("Edit"), for the composer to show. */
  edits: Emitter<string>
}

/**
 * Builds the chat's stores, sync engine and pagination. The stores hydrate from storage right here,
 * synchronously, so the first frame already shows the cached conversation and the waiting messages.
 * Called once per app launch; a second call over the same storage is a restart.
 */
export function createChatRuntime({
  chatApi,
  storage,
  clock,
  ids,
  getIdPolicy,
  online,
}: ChatRuntimeDeps): ChatRuntime {
  const thread = createThreadStore({ storage })
  const outbox = createOutboxStore({ storage, ids, clock })
  const connection = createConnectionStore(online)
  const engine = new SyncEngine({ chatApi, outbox, thread, connection, getIdPolicy, ids })
  const pagination = createPagination({ chatApi, thread, connection })
  return { thread, outbox, connection, engine, pagination, edits: createEmitter<string>() }
}
