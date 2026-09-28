import { usePaywallRuntime } from './paywall-context'
import type { PurchaseFlow } from './purchase-flow'

/** The stable flow instance. Call its methods on it: `flow.purchase(id)`, not a detached `purchase`. */
export function usePurchaseFlow(): PurchaseFlow {
  return usePaywallRuntime().purchaseFlow
}
