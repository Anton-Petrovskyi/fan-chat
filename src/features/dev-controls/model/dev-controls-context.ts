import { createContext, use } from 'react'

import type { FaultInjection, ServerControls } from '@/shared/api'

/** Built once by the composition root and provided with `<DevControlsContext value={…}>`. */
export type DevControlsRuntime = {
  faults: FaultInjection
  serverControls: ServerControls
  /**
   * Back to a first launch: client and server state, access and every switch. Keeps the history
   * seed and the store account. Rejects when a step failed; the app keeps running either way.
   */
  resetEverything(): Promise<void>
}

export const DevControlsContext = createContext<DevControlsRuntime | null>(null)

export function useDevControlsRuntime(): DevControlsRuntime {
  const runtime = use(DevControlsContext)
  if (runtime === null) throw new Error('DevControlsContext is not provided; bootstrap must provide it')
  return runtime
}
