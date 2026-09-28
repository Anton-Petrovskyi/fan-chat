import { isRecord } from '@/shared/lib'

import { readJson, writeJson } from './json-storage'
import { MemoryStorage } from './memory-storage'

type Counter = { count: number }

function isCounter(value: unknown): value is Counter {
  return isRecord(value) && typeof value.count === 'number'
}

describe('readJson and writeJson', () => {
  it('reads back what was written', async () => {
    const storage = new MemoryStorage()

    await writeJson(storage, 'server/chat', { count: 3 })

    expect(readJson(storage, 'server/chat', isCounter)).toEqual({ count: 3 })
  })

  it('returns null for a missing key', () => {
    expect(readJson(new MemoryStorage(), 'server/chat', isCounter)).toBeNull()
  })

  it('returns null instead of throwing for unparsable or wrongly shaped data', async () => {
    const storage = new MemoryStorage()
    await storage.setItem('broken', '{not json')
    await storage.setItem('wrong-shape', '{"count":"three"}')

    expect(readJson(storage, 'broken', isCounter)).toBeNull()
    expect(readJson(storage, 'wrong-shape', isCounter)).toBeNull()
  })
})
