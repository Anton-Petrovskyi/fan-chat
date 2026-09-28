import type { OutgoingMessage, ServerMessage } from '@/entities/message/model/types'

import { getDeliveryStatus, getThreadItemKey, isOwnMessage, isServerMessage } from './thread-item'

const FAN = 'fan-1'

const outgoing: OutgoingMessage = { clientId: 'c1', text: 'Hi', createdAt: 1, attempts: 0, status: 'queued' }
const confirmed: ServerMessage = {
  serverId: 'srv-9',
  seq: 9,
  clientId: 'c1',
  authorId: FAN,
  text: 'Hi',
  createdAt: 2,
}
const fromCreator: ServerMessage = {
  serverId: 'srv-8',
  seq: 8,
  authorId: 'creator',
  text: 'Yo',
  createdAt: 1,
}

describe('thread item helpers', () => {
  it('tells confirmed messages from outbox items', () => {
    expect(isServerMessage(confirmed)).toBe(true)
    expect(isServerMessage(outgoing)).toBe(false)
  })

  it('treats outbox items and the fan’s confirmed messages as own', () => {
    expect(isOwnMessage(outgoing, FAN)).toBe(true)
    expect(isOwnMessage(confirmed, FAN)).toBe(true)
    expect(isOwnMessage(fromCreator, FAN)).toBe(false)
  })

  it('shows confirmed messages as sent and outbox items by their status', () => {
    expect(getDeliveryStatus(confirmed)).toBe('sent')
    expect(getDeliveryStatus({ ...outgoing, status: 'sending' })).toBe('sending')
  })

  it('keeps the client id as key after the server confirms a message, so the bubble is not remounted', () => {
    const before = getThreadItemKey({ kind: 'message', message: outgoing })
    const after = getThreadItemKey({ kind: 'message', message: confirmed })

    expect(after).toBe(before)
    expect(getThreadItemKey({ kind: 'message', message: fromCreator })).toBe('message:srv-8')
    expect(getThreadItemKey({ kind: 'day', dayKey: '2026-09-28' })).toBe('day:2026-09-28')
  })
})
