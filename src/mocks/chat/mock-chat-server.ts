import { CREATOR, CURRENT_FAN_ID } from '@/entities/creator'
import { SimulatedNetwork } from '@/mocks/simulated-network'
import { ApiError, NetworkError } from '@/shared/api'
import type {
  Access,
  ChatApi,
  FaultInjection,
  FetchPageParams,
  FetchSinceParams,
  IncomingListener,
  MessageQuota,
  SendMessageRequest,
  SendMessageResponse,
  ServerMessage,
} from '@/shared/api'
import { FREE_MESSAGE_QUOTA, HISTORY_SEED, HISTORY_SIZE, MAX_MESSAGE_LENGTH } from '@/shared/config'
import { createEmitter, createSerialQueue, logger, tryCatch } from '@/shared/lib'
import type { Clock } from '@/shared/lib'
import { readJson, STORAGE_KEYS, writeJson } from '@/shared/storage'
import type { KeyValueStorage } from '@/shared/storage'

import {
  acceptFanMessage,
  appendCreatorMessages,
  appendedAt,
  createChatServerState,
  findAccepted,
  isChatServerState,
  lastSeqOf,
  quotaOf,
} from './chat-server-state'
import type { ChatServerState } from './chat-server-state'
import { createHistoryGenerator, generateCreatorText } from './history-generator'
import type { HistoryGenerator } from './history-generator'

/** The newest history message is this long before the server's first launch. */
const HISTORY_ENDS_BEFORE_FIRST_LAUNCH_MS = 10 * 60 * 1_000

/** Server-side read of paid access, with no network in between. */
export type AccessReader = { readAccess(): Access }

export type MockChatServerOptions = {
  storage: KeyValueStorage
  clock: Clock
  faults: FaultInjection
  billing: AccessReader
}

/**
 * The fake chat backend: 50,000 generated history messages plus everything accepted since,
 * persisted under its own key. Sends are idempotent by client id and handled one at a time.
 */
export class MockChatServer implements ChatApi {
  private state: ChatServerState
  private history: HistoryGenerator
  private readonly storage: KeyValueStorage
  private readonly clock: Clock
  private readonly faults: FaultInjection
  private readonly billing: AccessReader
  private readonly network: SimulatedNetwork
  private readonly writes = createSerialQueue()
  private readonly incoming = createEmitter<readonly ServerMessage[]>()

  constructor({ storage, clock, faults, billing }: MockChatServerOptions) {
    this.storage = storage
    this.clock = clock
    this.faults = faults
    this.billing = billing
    this.network = new SimulatedNetwork(clock, faults)
    const stored = readJson(storage, STORAGE_KEYS.serverChat, isChatServerState)
    this.state = stored ?? this.freshState()
    this.history = createHistory(this.state.historyEndsAt)
    // The first launch fixes the history's timestamps; store them before anything else happens.
    if (!stored) void this.persistFirstLaunch()
  }

  fetchPage({ beforeSeq, limit }: FetchPageParams): Promise<readonly ServerMessage[]> {
    return this.network.request(() => {
      const end = Math.min(beforeSeq ?? Infinity, lastSeqOf(this.state) + 1)
      return this.range(Math.max(1, end - limit), end)
    })
  }

  fetchSince({ afterSeq, limit }: FetchSinceParams): Promise<readonly ServerMessage[]> {
    return this.network.request(() => {
      const from = Math.max(1, afterSeq + 1)
      return this.range(from, Math.min(from + limit, lastSeqOf(this.state) + 1))
    })
  }

  send(request: SendMessageRequest): Promise<SendMessageResponse> {
    return this.network.request(async () => {
      const response = await this.writes.run(() => this.accept(request))
      await this.dropResponseIfAsked()
      return response
    })
  }

  fetchQuota(): Promise<MessageQuota> {
    return this.network.request(() => this.quota())
  }

  subscribe(onIncoming: IncomingListener): () => void {
    return this.incoming.subscribe(onIncoming)
  }

  /** The creator writes `count` messages. Pushed only while online, like a real socket. */
  async simulateIncoming(count: number): Promise<void> {
    const messages = await this.writes.run(async () => {
      const appended = appendCreatorMessages(this.state, count, {
        authorId: CREATOR.id,
        createdAt: this.clock.now(),
        textFor: (seq) => generateCreatorText(HISTORY_SEED, seq),
      })
      await this.commit(appended.state)
      return appended.messages
    })
    if (!this.faults.get().offline) this.incoming.emit(messages)
  }

  /** Forgets accepted messages, client ids and the quota; drops requests in flight. The seed stays. */
  async reset(): Promise<void> {
    this.network.dropConnections()
    await this.writes.run(() => this.commit(this.freshState()))
  }

  private async accept({ clientId, text }: SendMessageRequest): Promise<SendMessageResponse> {
    // A repeat returns the first result and is not charged again, whatever the flags say now.
    const existing = findAccepted(this.state, clientId)
    if (existing) return { message: existing, quota: this.quota() }

    await this.failIfAsked()
    if (text.length > MAX_MESSAGE_LENGTH) {
      throw new ApiError('MESSAGE_TOO_LONG', `Messages are limited to ${MAX_MESSAGE_LENGTH} characters`)
    }
    const hasAccess = this.hasAccess()
    if (!hasAccess && this.state.freeMessagesUsed >= FREE_MESSAGE_QUOTA) {
      throw new ApiError('PAYMENT_REQUIRED', 'The free messages are used up')
    }
    const draft = { clientId, text, authorId: CURRENT_FAN_ID, createdAt: this.clock.now() }
    const accepted = acceptFanMessage(this.state, draft, hasAccess)
    await this.commit(accepted.state)
    return { message: accepted.message, quota: this.quota() }
  }

  private async failIfAsked(): Promise<void> {
    const { failNextSend } = this.faults.get()
    if (failNextSend === null) return
    await this.faults.set({ failNextSend: null })
    throw failNextSend === 'recoverable'
      ? new ApiError('SERVER_ERROR', 'Simulated server error')
      : new ApiError('CONTENT_REJECTED', 'Simulated moderation rejection')
  }

  /** The bug's trigger: the message is stored, then the answer never reaches the app. */
  private async dropResponseIfAsked(): Promise<void> {
    if (!this.faults.get().dropResponseOnNextSend) return
    await this.faults.set({ dropResponseOnNextSend: false })
    throw new NetworkError('Simulated lost response; the server kept the message')
  }

  /** Persist first, then serve: no response mentions data the disk does not have. */
  private async commit(next: ChatServerState): Promise<void> {
    const [error] = await tryCatch(() => writeJson(this.storage, STORAGE_KEYS.serverChat, next))
    if (error) {
      logger.warn('The mock chat server could not persist its state', error)
      throw new ApiError('SERVER_ERROR', 'The server could not save the change')
    }
    if (next.historyEndsAt !== this.state.historyEndsAt) this.history = createHistory(next.historyEndsAt)
    this.state = next
  }

  private async persistFirstLaunch(): Promise<void> {
    // `commit` logs a failure; the next successful write stores the same timestamps.
    await tryCatch(() => this.writes.run(() => this.commit(this.state)))
  }

  private freshState(): ChatServerState {
    return createChatServerState(this.clock.now() - HISTORY_ENDS_BEFORE_FIRST_LAUNCH_MS)
  }

  private hasAccess(): boolean {
    return this.billing.readAccess().kind === 'active'
  }

  private quota(): MessageQuota {
    return quotaOf(this.state, this.hasAccess())
  }

  /** Messages with seq in [from, to), oldest first. */
  private range(from: number, to: number): ServerMessage[] {
    const messages: ServerMessage[] = []
    for (let seq = from; seq < to; seq += 1) {
      messages.push(seq <= HISTORY_SIZE ? this.history.messageAt(seq) : appendedAt(this.state, seq))
    }
    return messages
  }
}

function createHistory(endsAt: number): HistoryGenerator {
  return createHistoryGenerator({
    seed: HISTORY_SEED,
    size: HISTORY_SIZE,
    endsAt,
    fanId: CURRENT_FAN_ID,
    creatorId: CREATOR.id,
  })
}
