import type { OutgoingMessage, ServerMessage, ThreadItem } from '@/entities/message'

import { buildThreadItems, toDayKey } from './thread-items'

// Local noon, so the calendar day is the same in every time zone the tests run in.
const SEPT_27 = new Date(2026, 8, 27, 12).getTime()
const SEPT_28 = new Date(2026, 8, 28, 12).getTime()

const confirmed = (seq: number, createdAt: number, clientId?: string): ServerMessage => ({
  serverId: `srv-${seq}`,
  seq,
  clientId,
  authorId: 'creator',
  text: `#${seq}`,
  createdAt,
})

const outgoing = (clientId: string, createdAt = SEPT_28): OutgoingMessage => ({
  clientId,
  text: clientId,
  createdAt,
  attempts: 0,
  status: 'queued',
})

const describeRow = (item: ThreadItem) => {
  if (item.kind === 'day') return `day ${item.dayKey}`
  return 'serverId' in item.message ? `seq ${item.message.seq}` : `outbox ${item.message.clientId}`
}

describe('buildThreadItems', () => {
  it('lists confirmed messages by seq, then outgoing items in the order they were written', () => {
    const rows = buildThreadItems(
      [confirmed(1, SEPT_28), confirmed(2, SEPT_28 + 1)],
      [outgoing('b'), outgoing('a')]
    )

    expect(rows.map(describeRow)).toEqual(['day 2026-09-28', 'seq 1', 'seq 2', 'outbox b', 'outbox a'])
  })

  it('adds a day row before the first message of each calendar day, the outbox included', () => {
    const rows = buildThreadItems(
      [confirmed(1, SEPT_27), confirmed(2, SEPT_27 + 1)],
      [outgoing('today', SEPT_28)]
    )

    expect(rows.map(describeRow)).toEqual([
      'day 2026-09-27',
      'seq 1',
      'seq 2',
      'day 2026-09-28',
      'outbox today',
    ])
  })

  it('never repeats or goes back a day, even when a phone clock is behind the server', () => {
    const rows = buildThreadItems([confirmed(1, SEPT_27), confirmed(2, SEPT_28)], [outgoing('late', SEPT_27)])

    expect(rows.map(describeRow)).toEqual([
      'day 2026-09-27',
      'seq 1',
      'day 2026-09-28',
      'seq 2',
      'outbox late',
    ])
  })

  it('leaves out an outbox item the server already confirmed, so the message shows once', () => {
    const rows = buildThreadItems([confirmed(1, SEPT_28, 'c1')], [outgoing('c1'), outgoing('c2')])

    expect(rows.map(describeRow)).toEqual(['day 2026-09-28', 'seq 1', 'outbox c2'])
  })
})

describe('toDayKey', () => {
  it('formats the local calendar day with zero padding', () => {
    expect(toDayKey(new Date(2026, 0, 5, 23, 59).getTime())).toBe('2026-01-05')
  })
})
