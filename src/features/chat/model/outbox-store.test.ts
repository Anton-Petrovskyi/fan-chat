import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { createOutboxStore } from './outbox-store'
import type { OutboxStore } from './outbox-store'

/** A disk whose writes finish only when the test says so, or fail when asked. */
class ControlledStorage extends MemoryStorage {
  private pending: (() => void)[] = []
  failWrites = false
  holdWrites = false

  async setItem(key: string, value: string): Promise<void> {
    if (this.failWrites) throw new Error('Disk full')
    if (this.holdWrites) await new Promise<void>((resolve) => this.pending.push(resolve))
    await super.setItem(key, value)
  }

  async removeItem(key: string): Promise<void> {
    if (this.failWrites) throw new Error('Disk full')
    await super.removeItem(key)
  }

  finishWrites(): void {
    this.pending.splice(0).forEach((finish) => finish())
  }
}

async function enqueue(outbox: OutboxStore, text: string) {
  const [error, item] = await outbox.getState().enqueue(text)
  if (error) throw error
  return item
}

/** Calling it again with the same storage is an app restart. */
function setup(storage = new MemoryStorage(), ids = new CounterIdGenerator('msg')) {
  const outbox = createOutboxStore({ storage, ids, clock: systemClock })
  return { storage, ids, outbox, items: () => outbox.getState().items }
}

describe('outbox store', () => {
  it('persists before it shows queued: the message appears only once the write has finished', async () => {
    const storage = new ControlledStorage()
    const { outbox, items } = setup(storage)
    storage.holdWrites = true

    const enqueued = outbox.getState().enqueue('Hello')
    await Promise.resolve()

    expect(items()).toEqual([])
    storage.finishWrites()
    const [error, item] = await enqueued
    expect(error).toBeNull()
    expect(items()).toEqual([item])
    expect(item).toMatchObject({ clientId: 'msg-1', text: 'Hello', status: 'queued', attempts: 0 })
  })

  it('does not show a message as queued when it could not be persisted, and returns the error', async () => {
    const storage = new ControlledStorage()
    const { outbox, items } = setup(storage)
    storage.failWrites = true

    const [error, item] = await outbox.getState().enqueue('Hello')

    expect(error?.message).toBe('Disk full')
    expect(item).toBeNull()
    expect(items()).toEqual([])
  })

  it('generates the client id once: a store over the same storage after a restart has the same ids', async () => {
    const { storage, ids, outbox, items } = setup()
    await enqueue(outbox, 'one')
    await enqueue(outbox, 'two')

    const restarted = setup(storage, ids)

    expect(restarted.items()).toEqual(items())
    expect(restarted.items().map((item) => item.clientId)).toEqual(['msg-1', 'msg-2'])
  })

  it('an item found as sending after a restart becomes queued; a failed one keeps its error', async () => {
    const { storage, ids, outbox } = setup()
    const first = await enqueue(outbox, 'in flight')
    const second = await enqueue(outbox, 'refused')
    await outbox.getState().markSending(first.clientId)
    await outbox.getState().markSending(second.clientId)
    await outbox
      .getState()
      .markFailed(second.clientId, { code: 'CONTENT_REJECTED', recoverable: false, message: 'No' })

    const restarted = setup(storage, ids)

    expect(restarted.items()).toEqual([
      { clientId: 'msg-1', text: 'in flight', createdAt: expect.any(Number), attempts: 1, status: 'queued' },
      {
        clientId: 'msg-2',
        text: 'refused',
        createdAt: expect.any(Number),
        attempts: 1,
        status: 'failed',
        error: { code: 'CONTENT_REJECTED', recoverable: false, message: 'No' },
      },
    ])
  })

  it('keeps showing a status change when its write fails, so a flaky disk does not stall sending', async () => {
    const storage = new ControlledStorage()
    const { outbox, items } = setup(storage)
    const item = await enqueue(outbox, 'Hello')
    storage.failWrites = true

    await outbox.getState().markSending(item.clientId)

    expect(items().map((entry) => entry.status)).toEqual(['sending'])
  })

  it('reset empties the outbox on disk first, so a relaunch finds nothing waiting', async () => {
    const { storage, outbox, items } = setup()
    await enqueue(outbox, 'one')
    await enqueue(outbox, 'two')

    await outbox.getState().reset()

    expect(items()).toEqual([])
    expect(setup(storage).items()).toEqual([])
  })

  it('reset keeps the messages and rejects when the disk refuses, so none is lost silently', async () => {
    const storage = new ControlledStorage()
    const { outbox, items } = setup(storage)
    const item = await enqueue(outbox, 'Hello')
    storage.failWrites = true

    await expect(outbox.getState().reset()).rejects.toThrow('Disk full')

    expect(items()).toEqual([item])
  })
})
