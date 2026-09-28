/** A message the server has accepted. `seq` is the server's order and the only order that counts. */
export type ServerMessage = {
  serverId: string
  seq: number
  /** Set when the message was sent by a client; history and creator messages have none. */
  clientId?: string
  authorId: string
  text: string
  /** Stamped by the server when it accepts the message, so it grows with `seq`. */
  createdAt: number
}

/** Server-side message allowance. Travels with every successful send. */
export type MessageQuota = { kind: 'unlimited' } | { kind: 'limited'; limit: number; remaining: number }

export type FetchPageParams = {
  /** Return messages with a smaller seq. Omit for the newest page. */
  beforeSeq?: number
  limit: number
}

export type FetchSinceParams = {
  /** Return messages with a greater seq: the last seq the client has with no gap below it. */
  afterSeq: number
  limit: number
}

export type SendMessageRequest = {
  /** Generated once by the client and reused for every retry; the server's idempotency key. */
  clientId: string
  text: string
}

export type SendMessageResponse = {
  message: ServerMessage
  quota: MessageQuota
}

export type IncomingListener = (messages: readonly ServerMessage[]) => void

/**
 * The chat backend. Every call rejects with `NetworkError` when there is no connection and with
 * `ApiError` when the server refuses.
 */
export type ChatApi = {
  /**
   * Up to `limit` messages below `beforeSeq`, oldest first. Consecutive pages join with no gap or
   * overlap; fewer than `limit` messages means there is nothing older.
   */
  fetchPage(params: FetchPageParams): Promise<readonly ServerMessage[]>
  /**
   * Up to `limit` messages with a seq greater than `afterSeq`, oldest first. For catching up after
   * a gap, page by page: fewer than `limit` messages means the client has caught up. Never
   * unbounded, so a client that was away for long does not get the whole backlog in one response.
   */
  fetchSince(params: FetchSinceParams): Promise<readonly ServerMessage[]>
  /** Idempotent by `clientId`: a repeat returns the message accepted the first time. */
  send(request: SendMessageRequest): Promise<SendMessageResponse>
  fetchQuota(): Promise<MessageQuota>
  /**
   * New messages pushed while connected. Pushes missed while offline are not replayed; the client
   * recovers them with `fetchSince`. Returns the unsubscribe function.
   */
  subscribe(onIncoming: IncomingListener): () => void
}
