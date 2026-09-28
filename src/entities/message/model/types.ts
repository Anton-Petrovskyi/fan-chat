import type { ApiErrorCode, MessageQuota, ServerMessage } from '@/shared/api'

// The wire shapes belong to the API contract in `shared/api`; the domain uses them as they are.
export type { MessageQuota, ServerMessage }

/** Why a send failed, kept on the outbox item so the UI can explain it and pick the action. */
export type SendError = {
  code: ApiErrorCode | 'NETWORK'
  recoverable: boolean
  message: string
}

type OutgoingBase = {
  /** Generated once at enqueue; every retry and every restart reuses it. */
  clientId: string
  text: string
  createdAt: number
  attempts: number
}

/** A message in the client's outbox: not yet confirmed by the server. */
export type OutgoingMessage =
  | (OutgoingBase & { status: 'queued' })
  | (OutgoingBase & { status: 'sending' })
  | (OutgoingBase & { status: 'failed'; error: SendError })

export type ThreadMessage = ServerMessage | OutgoingMessage

/** What the status line of a bubble shows. Confirmed messages are `sent`. */
export type DeliveryStatus = OutgoingMessage['status'] | 'sent'

/** One row of the rendered thread. `dayKey` is the local calendar day, `YYYY-MM-DD`. */
export type ThreadItem = { kind: 'message'; message: ThreadMessage } | { kind: 'day'; dayKey: string }
