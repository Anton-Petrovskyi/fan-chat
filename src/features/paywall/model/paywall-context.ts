import { createContext, use } from 'react'

import type { EntitlementStore } from '@/entities/entitlement'

import type { PurchaseFlow } from './purchase-flow'

/** Built once by the composition root and provided with `<PaywallContext value={…}>`. */
export type PaywallRuntime = {
  entitlement: EntitlementStore
  purchaseFlow: PurchaseFlow
}

export const PaywallContext = createContext<PaywallRuntime | null>(null)

export function usePaywallRuntime(): PaywallRuntime {
  const runtime = use(PaywallContext)
  if (runtime === null) throw new Error('PaywallContext is not provided; bootstrap must provide it')
  return runtime
}
