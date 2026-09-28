import type { OutgoingMessage, SendError, ServerMessage } from '@/entities/message'
import type { ClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import { hasGapAbove } from '@/features/chat/lib/contiguous-seq'
import { nextToSend } from '@/features/chat/lib/outbox-reducer'
import { toSendError } from '@/features/chat/lib/send-error'
import { NetworkError } from '@/shared/api'
import type { ChatApi } from '@/shared/api'
import { PAGE_SIZE } from '@/shared/config'
import { createSerialQueue, logger, tryCatch } from '@/shared/lib'
import type { IdGenerator, Result } from '@/shared/lib'

import type { ConnectionStore } from './connection-store'
import type { OutboxStore } from './outbox-store'
import type { ThreadStore } from './thread-store'

export type SyncEngineDeps = {
  chatApi: ChatApi
  outbox: OutboxStore
  thread: ThreadStore
  connection: ConnectionStore
  /** Asked on every attempt, so switching the policy applies from the next send. */
  getIdPolicy: () => ClientIdPolicy
  ids: IdGenerator
}

/**
 * Keeps the thread and the outbox in step with the server. On start and on every reconnect it first
 * catches up on what it missed, then sends what is waiting: one message in flight, in the order
 * they were written, and a failed one is skipped rather than waited on. Catch-up and send passes
 * share one queue, so they never overlap. No React, and no knowledge of fault injection.
 */
export class SyncEngine {
  private readonly deps: SyncEngineDeps
  private readonly work = createSerialQueue()
  private pendingCatchUp: Promise<void> | null = null
  private pendingFlush: Promise<void> | null = null
  private unsubscribe: (() => void) | null = null
  /** Bumped by `start` and `stop`: work begun in an earlier session drops its results. */
  private session = 0

  constructor(deps: SyncEngineDeps) {
    this.deps = deps
  }

  start(): void {
    if (this.unsubscribe) return
    this.session += 1
    const session = this.session
    this.unsubscribe = this.deps.chatApi.subscribe((messages) => void this.receivePush(messages, session))
    if (this.isOnline()) void this.resume()
  }

  stop(): void {
    this.unsubscribe?.()
    this.unsubscribe = null
    this.session += 1
  }

  /** Known offline: nothing is sent and messages wait as queued. Back online: catch up, then send. */
  setOnline(online: boolean): void {
    const { connection } = this.deps
    if (connection.getState().online === online) return
    connection.getState().setOnline(online)
    if (online && this.unsubscribe) void this.resume()
  }

  /** Persists the message as queued (see `OutboxState.enqueue`), then sends in the background. */
  async send(text: string): Promise<Result<OutgoingMessage>> {
    const trimmed = text.trim()
    if (trimmed.length === 0) return [new Error('There is nothing to send'), null]
    const result = await this.deps.outbox.getState().enqueue(trimmed)
    if (result[0] === null) void this.flush()
    return result
  }

  async retry(clientId: string): Promise<void> {
    await this.deps.outbox.getState().retry(clientId)
    await this.flush()
  }

  /**
   * Queues again every failed message with this error code, in their order, then sends. Bootstrap
   * calls it with `PAYMENT_REQUIRED` once access is active: the reason those failed is gone.
   */
  async retryFailedWith(code: SendError['code']): Promise<void> {
    const { outbox } = this.deps
    const failed = outbox
      .getState()
      .items.filter((item) => item.status === 'failed' && item.error.code === code)
    for (const item of failed) await outbox.getState().retry(item.clientId)
    await this.flush()
  }

  discard(clientId: string): Promise<void> {
    return this.deps.outbox.getState().discard(clientId)
  }

  /**
   * "Edit" on a message refused for its text: takes it out of the outbox and returns the text for
   * the composer. `null` when the message is not a failed one (any more).
   */
  async takeBack(clientId: string): Promise<string | null> {
    const item = this.deps.outbox.getState().items.find((entry) => entry.clientId === clientId)
    if (item?.status !== 'failed') return null
    await this.deps.outbox.getState().discard(clientId)
    return item.text
  }

  /** Sends every queued message, one at a time. Calls made before a pass starts share it. */
  flush(): Promise<void> {
    this.pendingFlush ??= this.work.run(async () => {
      this.pendingFlush = null
      await this.sendQueued(this.session)
    })
    return this.pendingFlush
  }

  /** Called on start and reconnect; the paywall calls it once access changes. */
  async refreshQuota(): Promise<void> {
    const [error, quota] = await tryCatch(() => this.deps.chatApi.fetchQuota())
    if (error) return logger.warn('Could not load the message quota', error)
    await this.deps.thread.getState().setQuota(quota)
  }

  /** A lost response goes back to the queue by itself; what was missed arrives before anything is sent. */
  private async resume(): Promise<void> {
    await this.deps.outbox.getState().requeueNetworkFailures()
    await Promise.all([this.catchUp(), this.refreshQuota()])
    await this.flush()
  }

  private catchUp(): Promise<void> {
    this.pendingCatchUp ??= this.work.run(async () => {
      this.pendingCatchUp = null
      await this.catchUpNow(this.session)
    })
    return this.pendingCatchUp
  }

  /** First launch: the newest page (never the whole history). Afterwards: page by page after `lastSeq`. */
  private async catchUpNow(session: number): Promise<void> {
    if (this.deps.thread.getState().lastSeq === 0) return this.loadNewestPage(session)
    let caughtUp = false
    while (!caughtUp && this.canWork(session)) caughtUp = await this.fetchNextPage(session)
  }

  private async loadNewestPage(session: number): Promise<void> {
    const [error, page] = await tryCatch(() => this.deps.chatApi.fetchPage({ limit: PAGE_SIZE }))
    if (error) return logger.warn('Could not load the conversation; it loads on the next reconnect', error)
    if (!this.isCurrent(session)) return
    await this.deps.thread.getState().receiveNewestPage(page, PAGE_SIZE)
    await this.deps.outbox.getState().confirm(clientIdsOf(page))
  }

  /** One catch-up request. Returns true when there is nothing more to fetch, or no point trying. */
  private async fetchNextPage(session: number): Promise<boolean> {
    const afterSeq = this.deps.thread.getState().lastSeq
    const [error, page] = await tryCatch(() => this.deps.chatApi.fetchSince({ afterSeq, limit: PAGE_SIZE }))
    if (error) {
      logger.warn('Catch-up failed; it runs again on the next reconnect', error)
      return true
    }
    if (!this.isCurrent(session)) return true
    await this.apply(page)
    if (page.length < PAGE_SIZE) return true
    if (this.deps.thread.getState().lastSeq > afterSeq) return false
    logger.warn('Catch-up made no progress; stopping until the next reconnect', { afterSeq })
    return true
  }

  private async sendQueued(session: number): Promise<void> {
    while (this.canWork(session)) {
      const item = nextToSend(this.deps.outbox.getState().items)
      if (!item) return
      await this.sendOne(item.clientId, session)
    }
  }

  private async sendOne(clientId: string, session: number): Promise<void> {
    const { outbox, chatApi, thread } = this.deps
    await outbox.getState().markSending(clientId)
    // Discarded or confirmed by a catch-up while waiting for its turn: nothing to send.
    const item = outbox.getState().items.find((entry) => entry.clientId === clientId)
    if (item?.status !== 'sending') return

    const requestId = this.deps.getIdPolicy().idForAttempt(item, this.deps.ids)
    const [error, response] = await tryCatch(() => chatApi.send({ clientId: requestId, text: item.text }))
    if (!this.isCurrent(session)) return
    if (error) return this.handleSendError(item, error)

    await this.apply([response.message])
    // Done even if the server echoed another client id (the legacy per-attempt policy).
    await outbox.getState().confirm([clientId])
    await thread.getState().setQuota(response.quota)
    this.catchUpIfGap()
  }

  private async handleSendError(item: OutgoingMessage, error: Error): Promise<void> {
    const { outbox } = this.deps
    // The connection went away during the request: offline is not failure, the message waits.
    if (error instanceof NetworkError && !this.isOnline())
      return outbox.getState().markInterrupted(item.clientId)
    logger.info(`Send failed: ${error.message}`)
    await outbox.getState().markFailed(item.clientId, toSendError(error))
  }

  private async receivePush(messages: readonly ServerMessage[], session: number): Promise<void> {
    if (!this.isCurrent(session)) return
    await this.apply(messages)
    this.catchUpIfGap()
  }

  /** Merge into the thread, then drop the outbox items the server has confirmed. */
  private async apply(messages: readonly ServerMessage[]): Promise<void> {
    if (messages.length === 0) return
    await this.deps.thread.getState().receive(messages)
    await this.deps.outbox.getState().confirm(clientIdsOf(messages))
  }

  /** A message above `lastSeq` means something below it is missing: fetch it rather than hide the hole. */
  private catchUpIfGap(): void {
    const { lastSeq, messages } = this.deps.thread.getState()
    if (hasGapAbove(lastSeq, messages)) void this.catchUp()
  }

  private isOnline(): boolean {
    return this.deps.connection.getState().online
  }

  private isCurrent(session: number): boolean {
    return this.unsubscribe !== null && session === this.session
  }

  private canWork(session: number): boolean {
    return this.isCurrent(session) && this.isOnline()
  }
}

function clientIdsOf(messages: readonly ServerMessage[]): string[] {
  return messages.flatMap((message) => (message.clientId === undefined ? [] : [message.clientId]))
}
