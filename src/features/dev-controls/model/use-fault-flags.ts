import { useSyncExternalStore } from 'react'

import type { FaultFlags } from '@/shared/api'

import { useDevControlsRuntime } from './dev-controls-context'

/** The fault switches, live: a one-shot switch the server has just used shows off at once. */
export function useFaultFlags(): FaultFlags {
  const { faults } = useDevControlsRuntime()
  return useSyncExternalStore(
    (onChange) => faults.subscribe(onChange),
    () => faults.get()
  )
}
