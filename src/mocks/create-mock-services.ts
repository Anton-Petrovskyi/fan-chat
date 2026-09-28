import type { BillingBackend, ChatApi, FaultInjection, PurchaseStore, ServerControls } from '@/shared/api'
import type { Clock, IdGenerator } from '@/shared/lib'
import type { KeyValueStorage } from '@/shared/storage'

import { MockBillingBackend } from './billing/mock-billing-backend'
import { MockPurchaseStore } from './billing/mock-purchase-store'
import { MockChatServer } from './chat/mock-chat-server'
import { MockFaultInjection } from './fault-injection'

export type MockServicesDeps = {
  storage: KeyValueStorage
  clock: Clock
  ids: IdGenerator
}

/** Everything the app talks to, typed as ports so nothing above `bootstrap` sees a mock class. */
export type MockServices = {
  chatApi: ChatApi
  purchaseStore: PurchaseStore
  billingBackend: BillingBackend
  faults: FaultInjection
  serverControls: ServerControls
}

/**
 * Builds the fake backend over one storage. The app's own keys live beside it under `client/`;
 * a new call over the same storage is an app restart.
 */
export function createMockServices({ storage, clock, ids }: MockServicesDeps): MockServices {
  const faults = new MockFaultInjection(storage)
  const purchaseStore = new MockPurchaseStore({ storage, clock, ids, faults })
  const billingBackend = new MockBillingBackend({ storage, clock, faults, transactions: purchaseStore })
  const chatServer = new MockChatServer({ storage, clock, faults, billing: billingBackend })

  return {
    chatApi: chatServer,
    purchaseStore,
    billingBackend,
    faults,
    serverControls: {
      simulateIncoming: (count) => chatServer.simulateIncoming(count),
      reset: async () => {
        await chatServer.reset()
        await billingBackend.reset()
      },
      clearStoreAccount: () => purchaseStore.clearAccount(),
    },
  }
}
