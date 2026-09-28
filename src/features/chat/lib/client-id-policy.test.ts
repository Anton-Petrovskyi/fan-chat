import type { OutgoingMessage } from '@/entities/message'
import { CounterIdGenerator } from '@/shared/lib'

import { legacyPerAttemptIdPolicy, stableClientIdPolicy } from './client-id-policy'

const item: OutgoingMessage = { clientId: 'msg-1', text: 'Hi', createdAt: 0, attempts: 1, status: 'sending' }

describe('client id policies', () => {
  it('stable: every attempt carries the id generated at enqueue', () => {
    const ids = new CounterIdGenerator('attempt')

    const attempts = [1, 2, 3].map(() => stableClientIdPolicy.idForAttempt(item, ids))

    expect(attempts).toEqual(['msg-1', 'msg-1', 'msg-1'])
  })

  it('legacy: every attempt gets a fresh id, which is what lets a retry become a second message', () => {
    const ids = new CounterIdGenerator('attempt')

    const attempts = [1, 2].map(() => legacyPerAttemptIdPolicy.idForAttempt(item, ids))

    expect(attempts).toEqual(['attempt-1', 'attempt-2'])
  })
})
