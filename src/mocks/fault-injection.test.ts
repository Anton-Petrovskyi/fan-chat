import { DEFAULT_FAULT_FLAGS } from '@/shared/api'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { MockFaultInjection } from './fault-injection'

describe('MockFaultInjection', () => {
  it('starts with the defaults: online, no injected failures, stable ids', () => {
    expect(new MockFaultInjection(new MemoryStorage()).get()).toEqual(DEFAULT_FAULT_FLAGS)
  })

  it('applies a change at once and tells subscribers', () => {
    const faults = new MockFaultInjection(new MemoryStorage())
    const listener = jest.fn()
    faults.subscribe(listener)

    void faults.set({ offline: true })

    expect(faults.get().offline).toBe(true)
    expect(listener).toHaveBeenCalledWith({ ...DEFAULT_FAULT_FLAGS, offline: true })
  })

  it('persists the flags, so an app restarted while offline is still offline', async () => {
    const storage = new MemoryStorage()
    await new MockFaultInjection(storage).set({ offline: true, backendConfirmation: 'delayed' })

    const restarted = new MockFaultInjection(storage)

    expect(restarted.get()).toMatchObject({ offline: true, backendConfirmation: 'delayed' })
  })

  it('falls back to the defaults when the stored flags are unreadable', async () => {
    const storage = new MemoryStorage()
    await storage.setItem(STORAGE_KEYS.serverFaults, '{"offline":"yes"}')

    expect(new MockFaultInjection(storage).get()).toEqual(DEFAULT_FAULT_FLAGS)
  })
})
