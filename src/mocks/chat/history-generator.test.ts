import { HISTORY_SEED, HISTORY_SIZE, MAX_MESSAGE_LENGTH } from '@/shared/config'

import { createHistoryGenerator } from './history-generator'
import type { HistoryOptions } from './history-generator'

const OPTIONS: HistoryOptions = {
  seed: HISTORY_SEED,
  size: HISTORY_SIZE,
  endsAt: Date.parse('2026-09-28T12:00:00Z'),
  fanId: 'fan',
  creatorId: 'creator',
}

function generateAll(options = OPTIONS) {
  const history = createHistoryGenerator(options)
  return Array.from({ length: history.size }, (_, index) => history.messageAt(index + 1))
}

describe('createHistoryGenerator', () => {
  it('is repeatable: the same seq gives the same message across two generator instances', () => {
    const first = createHistoryGenerator(OPTIONS)
    const second = createHistoryGenerator(OPTIONS)

    for (const seq of [1, 2, 777, 25_000, HISTORY_SIZE]) {
      expect(second.messageAt(seq)).toEqual(first.messageAt(seq))
    }
    expect(first.messageAt(HISTORY_SIZE)).toMatchObject({
      seq: HISTORY_SIZE,
      serverId: `srv-${HISTORY_SIZE}`,
    })
  })

  it('generates all 50,000 messages in under 100 ms', () => {
    const startedAt = performance.now()
    const messages = generateAll()
    const elapsedMs = performance.now() - startedAt

    expect(messages).toHaveLength(50_000)
    expect(elapsedMs).toBeLessThan(100)
  })

  it('has timestamps that grow with seq and end just before endsAt', () => {
    const messages = generateAll()

    expect(
      messages.every((message, index) => index === 0 || message.createdAt > messages[index - 1].createdAt)
    ).toBe(true)
    expect(OPTIONS.endsAt - messages[messages.length - 1].createdAt).toBeLessThan(2_000)
  })

  it('spreads the newest 500 messages over more than one day, so day separators appear', () => {
    const newest = generateAll().slice(-500)
    const days = new Set(newest.map((message) => new Date(message.createdAt).toDateString()))

    expect(days.size).toBeGreaterThan(1)
  })

  it('mixes both authors and keeps every text short and non-empty', () => {
    const messages = generateAll()
    const authors = new Set(messages.map((message) => message.authorId))

    expect(authors).toEqual(new Set(['fan', 'creator']))
    expect(
      messages.every((message) => message.text.length > 0 && message.text.length <= MAX_MESSAGE_LENGTH)
    ).toBe(true)
  })

  it('gives a different history for a different seed', () => {
    const history = createHistoryGenerator(OPTIONS)
    const other = createHistoryGenerator({ ...OPTIONS, seed: OPTIONS.seed + 1 })
    const texts = (generator: typeof history) => [1, 2, 3, 4, 5].map((seq) => generator.messageAt(seq).text)

    expect(texts(other)).not.toEqual(texts(history))
  })

  it('refuses a seq outside the history', () => {
    const history = createHistoryGenerator(OPTIONS)

    expect(() => history.messageAt(0)).toThrow(RangeError)
    expect(() => history.messageAt(HISTORY_SIZE + 1)).toThrow(RangeError)
  })
})
