import { useStore } from 'zustand'

import type { Entitlement } from '@/entities/entitlement'

import { usePaywallRuntime } from './paywall-context'

/**
 * Reads a narrow slice of the entitlement, e.g. `useEntitlement((e) => e.access.kind === 'active')`.
 * Return a primitive or a stored reference: a new object per call re-renders forever.
 */
export function useEntitlement<T>(selector: (entitlement: Entitlement) => T): T {
  return useStore(usePaywallRuntime().entitlement, selector)
}
