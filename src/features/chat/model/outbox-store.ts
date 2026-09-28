import { createStore } from 'zustand/vanilla'
import type { StoreApi } from 'zustand/vanilla'

import type { OutgoingMessage, SendError } from '@/entities/message'
import { outboxReducer, recoverAfterRestart } from '@/features/chat/lib/outbox-reducer'
import type { OutboxAction } from '@/features/chat/lib/outbox-reducer'
import { isOutboxSnapshot } from '@/features/chat/lib/persisted-state'
import type { OutboxSnapshot } from '@/features/chat/lib/persisted-state'
import { createSerialQueue, logger, tryCatch } from '@/shared/lib'
import type { Clock, IdGenerator, Result } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

export type OutboxState = {
  /** Messages the server has not confirmed yet, in the order the user wrote them. */
  items: readonly OutgoingMessage[]
  /**
   * Generates the client id (once, for good), writes the outbox, and only then shows the message
   * as queued. When the write fails the message is not shown and the error comes back.
   */
  enqueue(text: string): Promise<Result<OutgoingMessage>>
  markSending(clientId: string): Promise<void>
  markFailed(clientId: string, error: SendError): Promise<void>
  markInterrupted(clientId: string): Promise<void>
  retry(clientId: string): Promise<void>
  requeueNetworkFailures(): Promise<void>
  discard(clientId: string): Promise<void>
  confirm(clientIds: readonly string[]): Promise<void>
  /**
   * "Reset everything": removes the outbox from storage, then empties it. Rejects and keeps the
   * items when the disk refuses, so nothing is shown as gone that would come back after a restart.
   */
  reset(): Promise<void>
}

export type OutboxStore = StoreApi<OutboxState>

export type OutboxStoreDeps = {
  storage: KeyValueStorage
  ids: IdGenerator
  clock: Clock
}

/**
 * The client's pending queue, persisted under its own key. Changes run one at a time: each applies
 * to the latest items, is written, then shown, so a send and a status change can not overwrite
 * each other on disk.
 */
export function createOutboxStore({ storage, ids, clock }: OutboxStoreDeps): OutboxStore {
  const stored = readJson(storage, STORAGE_KEYS.clientOutbox, isOutboxSnapshot)
  const changes = createSerialQueue()

  return createStore<OutboxState>()((set, get) => {
    /**
     * `durable`: the new state claims something is on disk ("queued"), so a failed write drops the
     * change. Status changes are shown even when their write fails: the disk is then one step
     * behind, and the worst case after a restart is a resend the idempotent server answers.
     */
    const commit = (action: OutboxAction, durable: boolean): Promise<Error | null> =>
      changes.run(async () => {
        const current = get().items
        const next = outboxReducer(current, action)
        if (next === current) return null
        const snapshot: OutboxSnapshot = { items: next }
        const [error] = await tryCatch(() => writeJson(storage, STORAGE_KEYS.clientOutbox, snapshot))
        if (error && durable) return error
        if (error) logger.warn(`The outbox change "${action.type}" was not saved`, error)
        set({ items: next })
        return null
      })

    const update = async (action: OutboxAction) => {
      await commit(action, false)
    }

    return {
      items: recoverAfterRestart(stored?.items ?? []),

      async enqueue(text) {
        const item: OutgoingMessage = {
          clientId: ids.next(),
          text,
          createdAt: clock.now(),
          attempts: 0,
          status: 'queued',
        }
        const error = await commit({ type: 'enqueued', item }, true)
        return error ? [error, null] : [null, item]
      },

      markSending: (clientId) => update({ type: 'sendStarted', clientId }),
      markFailed: (clientId, error) => update({ type: 'sendFailed', clientId, error }),
      markInterrupted: (clientId) => update({ type: 'sendInterrupted', clientId }),
      retry: (clientId) => update({ type: 'retried', clientId }),
      requeueNetworkFailures: () => update({ type: 'reconnected' }),
      discard: (clientId) => update({ type: 'discarded', clientId }),
      confirm: (clientIds) =>
        clientIds.length === 0 ? Promise.resolve() : update({ type: 'confirmed', clientIds }),
      reset: () =>
        changes.run(async () => {
          await storage.removeItem(STORAGE_KEYS.clientOutbox)
          set({ items: [] })
        }),
    }
  })
}
