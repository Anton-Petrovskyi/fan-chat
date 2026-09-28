import { createChatRuntime, legacyPerAttemptIdPolicy, stableClientIdPolicy } from '@/features/chat'
import type { ChatRuntime, ClientIdPolicy } from '@/features/chat'
import { createMockServices } from '@/mocks'
import type { MockServices } from '@/mocks'
import type { FaultFlags } from '@/shared/api'
import type { Clock, IdGenerator } from '@/shared/lib'
import type { KeyValueStorage } from '@/shared/storage'

export type AppRuntimeDeps = {
  storage: KeyValueStorage
  clock: Clock
  ids: IdGenerator
}

/**
 * Everything the app runs on, built once per launch. Each feature gets its own field and context;
 * the entitlement store and purchase flow join as another field.
 */
export type AppRuntime = {
  services: MockServices
  chat: ChatRuntime
}

/**
 * The composition root: the fake backend and the chat over one storage. The fault switches reach
 * the client only as what a real app would learn from the platform (online or not) and as the
 * choice of client id policy; the engine itself never reads them.
 */
export function createAppRuntime({ storage, clock, ids }: AppRuntimeDeps): AppRuntime {
  const services = createMockServices({ storage, clock, ids })
  const { faults } = services
  const chat = createChatRuntime({
    chatApi: services.chatApi,
    storage,
    clock,
    ids,
    getIdPolicy: () => idPolicyFor(faults.get()),
    online: !faults.get().offline,
  })
  // Stands in for a connectivity listener (NetInfo). The runtime lives as long as the app.
  faults.subscribe((flags) => chat.engine.setOnline(!flags.offline))
  return { services, chat }
}

/** "New client id per retry" brings the duplicate bug back for the demo; the default is the fix. */
function idPolicyFor(flags: FaultFlags): ClientIdPolicy {
  return flags.legacyIdPerRetry ? legacyPerAttemptIdPolicy : stableClientIdPolicy
}
