/** What a real backend would never expose to the app. Only the dev-controls sheet uses it. */
export type ServerControls = {
  /** The creator sends `count` messages. Pushed at once when online, recovered later when offline. */
  simulateIncoming(count: number): Promise<void>
  /**
   * Clears the chat server and the billing backend and drops the requests still in flight. Keeps
   * the history seed and the store account.
   */
  reset(): Promise<void>
  /** Forgets the store account's purchases, so "Restore purchases" finds nothing. */
  clearStoreAccount(): Promise<void>
}
