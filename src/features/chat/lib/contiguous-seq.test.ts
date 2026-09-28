import type { ServerMessage } from '@/entities/message'

import { advanceLastSeq, hasGapAbove } from './contiguous-seq'

const messages = (...seqs: number[]): ServerMessage[] =>
  seqs.map((seq) => ({ serverId: `srv-${seq}`, seq, authorId: 'creator', text: '', createdAt: seq }))

describe('advanceLastSeq', () => {
  it('advances over a gap-free run', () => {
    expect(advanceLastSeq(10, messages(8, 9, 10, 11, 12))).toBe(12)
  })

  it('stops at the first hole, so a message after it does not hide the hole', () => {
    const loaded = messages(10, 11, 13, 14)

    const lastSeq = advanceLastSeq(10, loaded)

    expect(lastSeq).toBe(11)
    expect(hasGapAbove(lastSeq, loaded)).toBe(true)
  })

  it('stays put when nothing new arrived, and then there is no gap', () => {
    const loaded = messages(5, 6, 7)

    expect(advanceLastSeq(7, loaded)).toBe(7)
    expect(hasGapAbove(7, loaded)).toBe(false)
    expect(hasGapAbove(0, [])).toBe(false)
  })
})
