import { useStore } from 'zustand'

import { usePaywallRuntime } from './paywall-context'
import type { ProductCatalog } from './purchase-flow'

/** Reads the products loaded by `PurchaseFlow.loadProducts()`, with a narrow selector. */
export function useProductCatalog<T>(selector: (catalog: ProductCatalog) => T): T {
  return useStore(usePaywallRuntime().purchaseFlow.catalog, selector)
}
