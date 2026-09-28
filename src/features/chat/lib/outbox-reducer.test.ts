import type { OutgoingMessage, SendError } from '@/entities/message'

import { nextToSend, outboxReducer, recoverAfterRestart, wasEnqueued } from './outbox-reducer'
import type { OutboxAction } from './outbox-reducer'

const queued = (clientId: string): OutgoingMessage => ({
  clientId,
  text: `text of ${clientId}`,
  createdAt: 0,
  attempts: 0,
  status: 'queued',
})

const LOST_RESPONSE: SendError = { code: 'NETWORK', recoverable: true, message: 'lost' }
const SERVER_ERROR: SendError = { code: 'SERVER_ERROR', recoverable: true, message: 'oops' }

const run = (items: readonly OutgoingMessage[], ...actions: OutboxAction[]) =>
  actions.reduce(outboxReducer, items)

const statuses = (items: readonly OutgoingMessage[]) => items.map((item) => `${item.clientId}:${item.status}`)

describe('outboxReducer', () => {
  it('moves an item queued → sending → failed → queued on retry, counting attempts and keeping the text', () => {
    const items = run(
      [queued('a')],
      { type: 'sendStarted', clientId: 'a' },
      { type: 'sendFailed', clientId: 'a', error: SERVER_ERROR },
      { type: 'retried', clientId: 'a' },
      { type: 'sendStarted', clientId: 'a' }
    )

    expect(items).toEqual([
      { clientId: 'a', text: 'text of a', createdAt: 0, attempts: 2, status: 'sending' },
    ])
  })

  it('on reconnect, a lost response goes back to the queue; other failures wait for the user', () => {
    const items = run(
      [queued('lost'), queued('refused')],
      { type: 'sendStarted', clientId: 'lost' },
      { type: 'sendFailed', clientId: 'lost', error: LOST_RESPONSE },
      { type: 'sendStarted', clientId: 'refused' },
      { type: 'sendFailed', clientId: 'refused', error: SERVER_ERROR },
      { type: 'reconnected' }
    )

    expect(statuses(items)).toEqual(['lost:queued', 'refused:failed'])
  })

  it('puts a send interrupted by going offline back in the queue', () => {
    const items = run(
      [queued('a')],
      { type: 'sendStarted', clientId: 'a' },
      { type: 'sendInterrupted', clientId: 'a' }
    )

    expect(statuses(items)).toEqual(['a:queued'])
  })

  it('removes confirmed items in any state, but discards only what is not in flight', () => {
    const sending = run([queued('a'), queued('b')], { type: 'sendStarted', clientId: 'a' })

    expect(outboxReducer(sending, { type: 'discarded', clientId: 'a' })).toBe(sending)
    expect(statuses(outboxReducer(sending, { type: 'discarded', clientId: 'b' }))).toEqual(['a:sending'])
    expect(outboxReducer(sending, { type: 'confirmed', clientIds: ['a', 'x'] })).toEqual([queued('b')])
  })

  it('returns the same array when an action changes nothing', () => {
    const items = [queued('a')]

    expect(outboxReducer(items, { type: 'enqueued', item: queued('a') })).toBe(items)
    expect(outboxReducer(items, { type: 'sendStarted', clientId: 'unknown' })).toBe(items)
    expect(outboxReducer(items, { type: 'retried', clientId: 'a' })).toBe(items)
    expect(outboxReducer(items, { type: 'reconnected' })).toBe(items)
    expect(outboxReducer(items, { type: 'confirmed', clientIds: ['b'] })).toBe(items)
  })
})

describe('recoverAfterRestart', () => {
  it('turns an item found as sending after a restart back into queued and keeps the rest', () => {
    const beforeCrash = run(
      [queued('a'), queued('b'), queued('c')],
      { type: 'sendStarted', clientId: 'a' },
      { type: 'sendFailed', clientId: 'a', error: SERVER_ERROR },
      { type: 'sendStarted', clientId: 'b' }
    )

    expect(statuses(recoverAfterRestart(beforeCrash))).toEqual(['a:failed', 'b:queued', 'c:queued'])
  })
})

describe('nextToSend', () => {
  it('picks the oldest queued item and skips failed ones', () => {
    const items = run(
      [queued('a'), queued('b')],
      { type: 'sendStarted', clientId: 'a' },
      { type: 'sendFailed', clientId: 'a', error: SERVER_ERROR }
    )

    expect(nextToSend(items)?.clientId).toBe('b')
    expect(nextToSend([])).toBeNull()
  })
})

describe('wasEnqueued', () => {
  it('is true only when a new message was written, not for status changes or removals', () => {
    const before = [queued('a')]

    expect(wasEnqueued(before, run(before, { type: 'enqueued', item: queued('b') }))).toBe(true)
    expect(wasEnqueued(before, run(before, { type: 'sendStarted', clientId: 'a' }))).toBe(false)
    expect(wasEnqueued(before, [])).toBe(false)
  })
})
