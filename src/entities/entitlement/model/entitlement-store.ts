import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'

import { entitlementMachine, INITIAL_ENTITLEMENT } from '@/entities/entitlement/lib/entitlement-machine'
import type { EntitlementEvent } from '@/entities/entitlement/lib/entitlement-machine'
import type { Access, Entitlement } from '@/entities/entitlement/model/types'
import { createSerialQueue, isRecord, logger, tryCatch } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

/** What survives a restart. `flow` and `lastError` belong to the running session only. */
type PersistedEntitlement = Pick<Entitlement, 'access' | 'pendingTransactionId' | 'processedTransactionIds'>

export type EntitlementStoreState = Entitlement & {
  /**
   * The only writer. Applies events one at a time through `entitlementMachine`. When access, the
   * pending transaction or the processed list changes, the storage write finishes before the new
   * state is shown. Resolves `false` when the machine ignored the event. Never rejects.
   */
  dispatch(event: EntitlementEvent): Promise<boolean>
}

export type EntitlementStore = StoreApi<EntitlementStoreState>

export type EntitlementStoreDeps = { storage: KeyValueStorage }

/** Client cache of paid access. Hydrates synchronously, so the first frame already knows it. */
export function createEntitlementStore({ storage }: EntitlementStoreDeps): EntitlementStore {
  const events = createSerialQueue()
  return createStore<EntitlementStoreState>()((set, get) => ({
    ...hydrate(storage),
    dispatch: (event) =>
      events.run(async () => {
        const current = get()
        const next = entitlementMachine(current, event)
        if (next === current) return false
        if (changesPersistedPart(current, next)) await persist(storage, next)
        set(next)
        return true
      }),
  }))
}

function hydrate(storage: KeyValueStorage): Entitlement {
  const saved = readJson(storage, STORAGE_KEYS.clientEntitlement, isPersistedEntitlement)
  if (saved === null) return INITIAL_ENTITLEMENT
  return {
    ...INITIAL_ENTITLEMENT,
    access: saved.access,
    pendingTransactionId: saved.pendingTransactionId,
    processedTransactionIds: saved.processedTransactionIds,
  }
}

function changesPersistedPart(current: Entitlement, next: Entitlement): boolean {
  return (
    current.access !== next.access ||
    current.pendingTransactionId !== next.pendingTransactionId ||
    current.processedTransactionIds !== next.processedTransactionIds
  )
}

async function persist(storage: KeyValueStorage, state: Entitlement): Promise<void> {
  const saved: PersistedEntitlement = {
    access: state.access,
    pendingTransactionId: state.pendingTransactionId,
    processedTransactionIds: state.processedTransactionIds,
  }
  const [error] = await tryCatch(() => writeJson(storage, STORAGE_KEYS.clientEntitlement, saved))
  // Still applied: the backend owns access and the store account keeps the transactions, so
  // "Restore purchases" rebuilds a cache that did not reach the disk.
  if (error) logger.warn('Entitlement was not saved; the change holds for this session only', error)
}

function isPersistedEntitlement(value: unknown): value is PersistedEntitlement {
  return (
    isRecord(value) &&
    isAccess(value.access) &&
    (value.pendingTransactionId === null || typeof value.pendingTransactionId === 'string') &&
    Array.isArray(value.processedTransactionIds) &&
    value.processedTransactionIds.every((id) => typeof id === 'string')
  )
}

function isAccess(value: unknown): value is Access {
  if (!isRecord(value)) return false
  if (value.kind === 'none') return true
  return value.kind === 'active' && typeof value.productId === 'string' && typeof value.grantedAt === 'number'
}
