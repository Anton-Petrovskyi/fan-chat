import { MemoryStorage } from './memory-storage'

describe('MemoryStorage', () => {
  it('returns null for a key that was never written', () => {
    expect(new MemoryStorage().getItem('client/outbox')).toBeNull()
  })

  it('reads back a written value synchronously once the write resolves', async () => {
    const storage = new MemoryStorage()

    await storage.setItem('client/outbox', '["a"]')

    expect(storage.getItem('client/outbox')).toBe('["a"]')
  })

  it('overwrites an existing value', async () => {
    const storage = new MemoryStorage()

    await storage.setItem('key', 'first')
    await storage.setItem('key', 'second')

    expect(storage.getItem('key')).toBe('second')
  })

  it('removes a key and lists the remaining keys', async () => {
    const storage = new MemoryStorage()
    await storage.setItem('client/outbox', '[]')
    await storage.setItem('server/chat', '{}')

    await storage.removeItem('client/outbox')

    expect(storage.getItem('client/outbox')).toBeNull()
    expect(storage.getAllKeys()).toEqual(['server/chat'])
  })

  it('keeps separate instances isolated', async () => {
    const first = new MemoryStorage()
    const second = new MemoryStorage()

    await first.setItem('key', 'value')

    expect(second.getItem('key')).toBeNull()
  })
})
