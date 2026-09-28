import type { OutgoingMessage } from '@/entities/message'
import type { IdGenerator } from '@/shared/lib'

/**
 * Which client id a send attempt carries. The sync engine asks the policy and never decides
 * itself; bootstrap picks the policy, so the engine knows nothing about the dev toggle.
 */
export type ClientIdPolicy = {
  idForAttempt(item: OutgoingMessage, ids: IdGenerator): string
}

/**
 * The fix. Every attempt carries the id generated once at enqueue, including retries after a lost
 * response and resends after a restart, so the server recognises a repeat and answers with the
 * message it already stored.
 */
export const stableClientIdPolicy: ClientIdPolicy = {
  idForAttempt: (item) => item.clientId,
}

/**
 * The bug, kept only to reproduce it. A fresh id per attempt: when a response is lost, the retry
 * looks like a new message to the server, which stores it a second time.
 */
export const legacyPerAttemptIdPolicy: ClientIdPolicy = {
  idForAttempt: (_item, ids) => ids.next(),
}
