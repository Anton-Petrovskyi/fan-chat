/** Switches for the simulated failures. The dev-controls sheet writes them; only the mocks read them. */
export type FaultFlags = {
  /** Every chat and billing call fails with `NetworkError` before reaching the server. */
  offline: boolean
  /** One-shot: the server accepts and stores the next send, then the response is lost. */
  dropResponseOnNextSend: boolean
  /** One-shot: the next new send is refused (`SERVER_ERROR` or `CONTENT_REJECTED`). */
  failNextSend: 'recoverable' | 'non-recoverable' | null
  /** Bug demo: bootstrap switches the client to a fresh client id per retry. */
  legacyIdPerRetry: boolean
  backendConfirmation: 'immediate' | 'delayed' | 'fail'
  purchaseOutcome: 'success' | 'cancel' | 'fail'
}

export const DEFAULT_FAULT_FLAGS: FaultFlags = {
  offline: false,
  dropResponseOnNextSend: false,
  failNextSend: null,
  legacyIdPerRetry: false,
  backendConfirmation: 'immediate',
  purchaseOutcome: 'success',
}

export type FaultInjection = {
  get(): FaultFlags
  /** Applies and announces the change at once; the returned promise settles when it is persisted. */
  set(patch: Partial<FaultFlags>): Promise<void>
  subscribe(listener: (flags: FaultFlags) => void): () => void
}
