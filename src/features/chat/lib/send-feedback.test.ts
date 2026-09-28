import type { OutgoingMessage, SendError, ServerMessage } from '@/entities/message'

import { getSendFeedback } from './send-feedback'

const queued = (clientId: string): OutgoingMessage => ({
  clientId,
  text: clientId,
  createdAt: 0,
  attempts: 0,
  status: 'queued',
})
const sending = (clientId: string): OutgoingMessage => ({
  ...queued(clientId),
  attempts: 1,
  status: 'sending',
})
const failed = (clientId: string, error: SendError): OutgoingMessage => ({
  ...queued(clientId),
  attempts: 1,
  status: 'failed',
  error,
})
const confirmedAs = (clientId: string): ServerMessage => ({
  serverId: `srv-${clientId}`,
  seq: 1,
  clientId,
  authorId: 'fan',
  text: clientId,
  createdAt: 0,
})

const LOST: SendError = { code: 'NETWORK', recoverable: true, message: 'x' }
const REJECTED: SendError = { code: 'CONTENT_REJECTED', recoverable: false, message: 'x' }

describe('getSendFeedback', () => {
  it('announces a message that just failed, with a warning when Retry will do', () => {
    expect(getSendFeedback([sending('a')], [failed('a', LOST)], [])).toEqual([
      { kind: 'failed', code: 'NETWORK', recoverable: true, haptic: 'warning' },
    ])
  })

  it('announces a failure that needs another action with an error haptic', () => {
    expect(getSendFeedback([sending('a')], [failed('a', REJECTED)], [])).toEqual([
      { kind: 'failed', code: 'CONTENT_REJECTED', recoverable: false, haptic: 'error' },
    ])
  })

  it('does not announce a message that was already failed again', () => {
    const before = [failed('a', LOST), sending('b')]
    const after = [failed('a', LOST), queued('b')]

    expect(getSendFeedback(before, after, [])).toEqual([])
  })

  it('announces "sent" for a message that left the outbox because the server confirmed it', () => {
    expect(getSendFeedback([sending('a'), queued('b')], [queued('b')], [confirmedAs('a')])).toEqual([
      { kind: 'sent' },
    ])
  })

  it('stays quiet for a message the user discarded', () => {
    expect(getSendFeedback([failed('a', LOST)], [], [confirmedAs('other')])).toEqual([])
  })

  it('stays quiet when nothing changed', () => {
    const items = [queued('a')]

    expect(getSendFeedback(items, items, [])).toEqual([])
  })
})
