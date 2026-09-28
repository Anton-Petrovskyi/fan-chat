import type { Access } from '@/entities/entitlement/model/types'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { createEntitlementStore } from './entitlement-store'

const ACTIVE: Access = { kind: 'active', productId: 'all_access_monthly', grantedAt: 1_000 }

/** Holds every write until `release()`, so a test can look at the state while the write is on its way. */
class GatedStorage extends MemoryStorage {
  writes = 0
  private readonly waiting: (() => void)[] = []

  override async setItem(key: string, value: string): Promise<void> {
    this.writes += 1
    await new Promise<void>((resolve) => this.waiting.push(resolve))
    return super.setItem(key, value)
  }

  release(): void {
    this.waiting.splice(0).forEach((resolve) => resolve())
  }
}

class FailingStorage extends MemoryStorage {
  override async setItem(): Promise<void> {
    throw new Error('disk full')
  }
}

function setup(storage = new MemoryStorage()) {
  const store = createEntitlementStore({ storage })
  const dispatch = store.getState().dispatch
  const payAndConfirm = async (transactionId: string) => {
    await dispatch({ type: 'purchaseStarted' })
    await dispatch({ type: 'storeSucceeded', transactionId })
    await dispatch({ type: 'backendConfirmed', transactionId, access: ACTIVE })
  }
  return { storage, store, dispatch, payAndConfirm }
}

describe('createEntitlementStore', () => {
  it('persists access and processed transactions; a new store over the same storage has them at once', async () => {
    const storage = new MemoryStorage()
    await setup(storage).payAndConfirm('tx-1')

    const restarted = setup(storage).store.getState()

    expect(restarted).toMatchObject({
      access: ACTIVE,
      flow: 'idle',
      pendingTransactionId: null,
      processedTransactionIds: ['tx-1'],
      lastError: null,
    })
  })

  it('a restart while confirming starts idle with the paid transaction still pending', async () => {
    const storage = new MemoryStorage()
    const before = setup(storage)
    await before.dispatch({ type: 'purchaseStarted' })
    await before.dispatch({ type: 'storeSucceeded', transactionId: 'tx-1' })

    const after = setup(storage).store.getState()

    expect(after).toMatchObject({ flow: 'idle', pendingTransactionId: 'tx-1', access: { kind: 'none' } })
    expect(JSON.parse(storage.getItem(STORAGE_KEYS.clientEntitlement) ?? '{}')).not.toHaveProperty('flow')
  })

  it('writes to storage before it shows the new access', async () => {
    const storage = new GatedStorage()
    const { store, dispatch } = setup(storage)
    await dispatch({ type: 'purchaseStarted' })
    const paid = dispatch({ type: 'storeSucceeded', transactionId: 'tx-1' })
    await new Promise(setImmediate)

    expect(storage.writes).toBe(1)
    expect(store.getState().pendingTransactionId).toBeNull()

    storage.release()
    await paid

    expect(store.getState().pendingTransactionId).toBe('tx-1')
  })

  it('does not write when only the flow changes or an event is ignored', async () => {
    const storage = new GatedStorage()
    const { store, dispatch } = setup(storage)

    await dispatch({ type: 'purchaseStarted' })
    await dispatch({ type: 'purchaseStarted' })

    expect(store.getState().flow).toBe('purchasing')
    expect(storage.writes).toBe(0)
  })

  it('still applies the change for this session when the write fails', async () => {
    const { store, payAndConfirm } = setup(new FailingStorage())

    await payAndConfirm('tx-1')

    expect(store.getState().access).toEqual(ACTIVE)
  })

  it('starts with no access when the saved data is corrupt', () => {
    const storage = new MemoryStorage()
    void storage.setItem(STORAGE_KEYS.clientEntitlement, '{"access":{"kind":"active"}}')

    expect(setup(storage).store.getState().access).toEqual({ kind: 'none' })
  })

  it('reset clears everything, on disk too', async () => {
    const storage = new MemoryStorage()
    const { dispatch, payAndConfirm } = setup(storage)
    await payAndConfirm('tx-1')

    await dispatch({ type: 'reset' })

    expect(setup(storage).store.getState()).toMatchObject({
      access: { kind: 'none' },
      pendingTransactionId: null,
      processedTransactionIds: [],
    })
  })
})
