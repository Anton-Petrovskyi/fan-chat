import { DEFAULT_FAULT_FLAGS } from '@/shared/api'
import type { FaultFlags, FaultInjection } from '@/shared/api'
import { createEmitter, isRecord, logger, tryCatch } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

/**
 * Fault switches, persisted so they survive a force-quit: messages sent "offline" must still be
 * waiting after a relaunch, which needs the simulated network to still be off.
 */
export class MockFaultInjection implements FaultInjection {
  private flags: FaultFlags
  private readonly changes = createEmitter<FaultFlags>()

  constructor(private readonly storage: KeyValueStorage) {
    this.flags = readJson(storage, STORAGE_KEYS.serverFaults, isFaultFlags) ?? DEFAULT_FAULT_FLAGS
  }

  get(): FaultFlags {
    return this.flags
  }

  async set(patch: Partial<FaultFlags>): Promise<void> {
    const next = { ...this.flags, ...patch }
    this.flags = next
    this.changes.emit(next)
    const [error] = await tryCatch(() => writeJson(this.storage, STORAGE_KEYS.serverFaults, next))
    if (error) logger.warn('Fault flags were not persisted', error)
  }

  subscribe(listener: (flags: FaultFlags) => void): () => void {
    return this.changes.subscribe(listener)
  }
}

function isFaultFlags(value: unknown): value is FaultFlags {
  return (
    isRecord(value) &&
    typeof value.offline === 'boolean' &&
    typeof value.dropResponseOnNextSend === 'boolean' &&
    (value.failNextSend === null ||
      value.failNextSend === 'recoverable' ||
      value.failNextSend === 'non-recoverable') &&
    typeof value.legacyIdPerRetry === 'boolean' &&
    ['immediate', 'delayed', 'fail'].includes(String(value.backendConfirmation)) &&
    ['success', 'cancel', 'fail'].includes(String(value.purchaseOutcome))
  )
}
