import { createEntitlementStore } from '@/entities/entitlement'
import type { EntitlementStore } from '@/entities/entitlement'
import { createChatRuntime, legacyPerAttemptIdPolicy, stableClientIdPolicy } from '@/features/chat'
import type { ChatRuntime, ClientIdPolicy } from '@/features/chat'
import { createHistoryPreload } from '@/features/dev-controls'
import type { DevControlsRuntime } from '@/features/dev-controls'
import { PurchaseFlow } from '@/features/paywall'
import type { PaywallRuntime } from '@/features/paywall'
import { createMockServices } from '@/mocks'
import type { MockServices } from '@/mocks'
import { DEFAULT_FAULT_FLAGS } from '@/shared/api'
import type { FaultFlags } from '@/shared/api'
import { frameProbe, tryCatch } from '@/shared/lib'
import type { Clock, IdGenerator } from '@/shared/lib'
import type { KeyValueStorage } from '@/shared/storage'

export type AppRuntimeDeps = {
  storage: KeyValueStorage
  clock: Clock
  ids: IdGenerator
}

/** Everything the app runs on, built once per launch. Each feature gets its own field and context. */
export type AppRuntime = {
  services: MockServices
  chat: ChatRuntime
  paywall: PaywallRuntime
  devControls: DevControlsRuntime
}

/** What starting and resetting work on; the dev controls are built on top of it. */
type CoreRuntime = Omit<AppRuntime, 'devControls'>

/**
 * The composition root: the fake backend, the chat and the paywall over one storage. The fault
 * switches reach the client only as what a real app would learn from the platform (online or not)
 * and as the choice of client id policy; the engine itself never reads them. Features never import
 * each other: the chat follows paid access through the glue below.
 */
export function createAppRuntime({ storage, clock, ids }: AppRuntimeDeps): AppRuntime {
  const services = createMockServices({ storage, clock, ids })
  const { faults, purchaseStore, billingBackend } = services
  const chat = createChatRuntime({
    chatApi: services.chatApi,
    storage,
    clock,
    ids,
    getIdPolicy: () => idPolicyFor(faults.get()),
    online: !faults.get().offline,
  })
  const entitlement = createEntitlementStore({ storage })
  const purchaseFlow = new PurchaseFlow({ purchaseStore, billingBackend, entitlement })

  // Stands in for a connectivity listener (NetInfo). The runtime lives as long as the app.
  faults.subscribe((flags) => chat.engine.setOnline(!flags.offline))
  chat.connection.subscribe((now, before) => {
    if (now.online && !before.online) void refreshPaidAccess(purchaseFlow)
  })
  followAccess(chat, entitlement)
  const core: CoreRuntime = { services, chat, paywall: { entitlement, purchaseFlow } }
  return {
    ...core,
    devControls: {
      faults,
      serverControls: services.serverControls,
      resetEverything: () => resetEverything(core),
      frameProbe,
      historyPreload: createHistoryPreload((count, onPage) => chat.pagination.loadOlderPages(count, onPage)),
    },
  }
}

/**
 * Starts what runs while the app is open and returns the matching stop. Launch counts as a
 * reconnect: a purchase left pending by a restart is confirmed, and access is re-read.
 */
export function startAppRuntime({ chat, paywall }: CoreRuntime): () => void {
  chat.engine.start()
  void paywall.purchaseFlow.loadProducts()
  void refreshPaidAccess(paywall.purchaseFlow)
  return () => chat.engine.stop()
}

/**
 * "Reset everything" in the developer tools: stop, clear, then start as on a first launch. The
 * history seed and the store account stay, so "Restore purchases" can bring access back.
 * The server goes first: resetting it drops the requests still in flight, so no answer from
 * before the reset can land in the cleared client state. The app starts again even when a step
 * failed, and the failure is passed on for the sheet to show.
 */
async function resetEverything(runtime: CoreRuntime): Promise<void> {
  runtime.chat.engine.stop()
  const [error] = await tryCatch(() => clearEverything(runtime))
  // The stop returned here is not needed: `RuntimeProvider` keeps the one from launch, same engine.
  startAppRuntime(runtime)
  if (error) throw error
}

/** Server, then the client's conversation, outbox and access, then the switches (network back on). */
async function clearEverything({ services, chat, paywall }: CoreRuntime): Promise<void> {
  await services.serverControls.reset()
  await chat.thread.getState().reset()
  await chat.outbox.getState().reset()
  await paywall.entitlement.getState().dispatch({ type: 'reset' })
  await services.faults.set(DEFAULT_FAULT_FLAGS)
}

/** "New client id per retry" brings the duplicate bug back for the demo; the default is the fix. */
function idPolicyFor(flags: FaultFlags): ClientIdPolicy {
  return flags.legacyIdPerRetry ? legacyPerAttemptIdPolicy : stableClientIdPolicy
}

/** The backend owns access: confirm what the store already charged for, then read what it grants. */
async function refreshPaidAccess(purchaseFlow: PurchaseFlow): Promise<void> {
  await purchaseFlow.resumePending()
  await purchaseFlow.syncAccess()
}

/**
 * The quota is server state that depends on access, so it is re-read whenever access changes.
 * Messages refused for the quota go out by themselves once access is active.
 */
function followAccess({ engine }: ChatRuntime, entitlement: EntitlementStore): void {
  entitlement.subscribe((now, before) => {
    if (now.access.kind === before.access.kind) return
    void engine.refreshQuota()
    if (now.access.kind === 'active') void engine.retryFailedWith('PAYMENT_REQUIRED')
  })
}
