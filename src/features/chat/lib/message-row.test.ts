import type { OutgoingMessage, ServerMessage } from '@/entities/message'

import { NEW_MESSAGE_WINDOW_MS, toMessageRow } from './message-row'
import { formatTimeLabel } from './time-labels'

const FAN = 'fan'
const NOW = new Date(2026, 8, 28, 17, 40).getTime()

const confirmed = (overrides: Partial<ServerMessage> = {}): ServerMessage => ({
  serverId: 'srv-1',
  seq: 1,
  authorId: 'creator',
  text: 'Hello',
  createdAt: NOW - 60_000,
  ...overrides,
})

const queued: OutgoingMessage = { clientId: 'c-1', text: 'Hi', createdAt: NOW, attempts: 0, status: 'queued' }

describe('toMessageRow', () => {
  it('shows a creator message as received and sent, with the server time', () => {
    expect(toMessageRow(confirmed(), FAN, NOW)).toEqual({
      clientId: null,
      text: 'Hello',
      isOwn: false,
      status: 'sent',
      timeLabel: formatTimeLabel(NOW - 60_000),
      errorCode: null,
      recoverable: false,
      isNew: false,
    })
  })

  it('shows a queued message as own, with the time it was written and its client id', () => {
    expect(toMessageRow(queued, FAN, NOW)).toMatchObject({
      clientId: 'c-1',
      isOwn: true,
      status: 'queued',
      timeLabel: formatTimeLabel(NOW),
      isNew: true,
    })
  })

  it('carries a failed message’s error code and whether it can be retried', () => {
    const failed: OutgoingMessage = {
      ...queued,
      status: 'failed',
      error: { code: 'PAYMENT_REQUIRED', recoverable: false, message: 'x' },
    }

    expect(toMessageRow(failed, FAN, NOW)).toMatchObject({
      status: 'failed',
      errorCode: 'PAYMENT_REQUIRED',
      recoverable: false,
    })
  })

  it('treats a confirmed message of the fan as own', () => {
    expect(toMessageRow(confirmed({ authorId: FAN, clientId: 'c-1' }), FAN, NOW).isOwn).toBe(true)
  })

  it('is new only for a moment after it was written, so loaded history never animates in', () => {
    const justNow = toMessageRow(confirmed({ createdAt: NOW - NEW_MESSAGE_WINDOW_MS + 1 }), FAN, NOW)
    const earlier = toMessageRow(confirmed({ createdAt: NOW - NEW_MESSAGE_WINDOW_MS }), FAN, NOW)

    expect(justNow.isNew).toBe(true)
    expect(earlier.isNew).toBe(false)
  })
})
