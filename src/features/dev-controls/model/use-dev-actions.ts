import type { FaultFlags } from '@/shared/api'

import { useDevControlsRuntime } from './dev-controls-context'

/** The task's scenario: four messages from the creator arrive while the fan is offline. */
export const INCOMING_MESSAGE_COUNT = 4

export type DevActions = {
  /** Applies at once; the sheet follows through `useFaultFlags`. */
  setFaults(patch: Partial<FaultFlags>): void
  receiveCreatorMessages(): Promise<void>
  resetEverything(): Promise<void>
  clearStorePurchases(): Promise<void>
}

export function useDevActions(): DevActions {
  const { faults, serverControls, resetEverything } = useDevControlsRuntime()
  return {
    // Never rejects: a flag that did not reach the disk is logged and still applies for this session.
    setFaults: (patch) => void faults.set(patch),
    receiveCreatorMessages: () => serverControls.simulateIncoming(INCOMING_MESSAGE_COUNT),
    resetEverything,
    clearStorePurchases: () => serverControls.clearStoreAccount(),
  }
}
