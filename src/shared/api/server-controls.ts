/** What a real backend would never expose to the app. Only the dev-controls sheet uses it. */
export type ServerControls = {
  /** The creator sends `count` messages. Pushed at once when online, recovered later when offline. */
  simulateIncoming(count: number): Promise<void>
  /** Clears the chat server and the billing backend. Keeps the history seed and the store account. */
  reset(): Promise<void>
}
