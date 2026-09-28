import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { ChatRuntimeContext } from '@/features/chat'
import { DevControlsContext } from '@/features/dev-controls'
import { PaywallContext, PurchaseFeedback } from '@/features/paywall'
import { systemClock, systemIdGenerator } from '@/shared/lib'
import { SqliteKvStorage } from '@/shared/storage'

import { createAppRuntime, startAppRuntime } from './create-app-runtime'
import type { AppRuntime } from './create-app-runtime'

let appRuntime: AppRuntime | null = null

/** One runtime per JS context: a remount (fast refresh) must not start a second sync engine. */
function getAppRuntime(): AppRuntime {
  appRuntime ??= createAppRuntime({
    storage: new SqliteKvStorage(),
    clock: systemClock,
    ids: systemIdGenerator,
  })
  return appRuntime
}

export type RuntimeProviderProps = {
  children: ReactNode
}

/**
 * Gives each feature its part of the runtime and runs it while mounted. Purchase feedback (haptics,
 * VoiceOver) is mounted here, not in the paywall sheet: a delayed confirmation may land after the
 * sheet is closed.
 */
export function RuntimeProvider({ children }: RuntimeProviderProps) {
  const runtime = getAppRuntime()

  useEffect(() => startAppRuntime(runtime), [runtime])

  return (
    <ChatRuntimeContext value={runtime.chat}>
      <PaywallContext value={runtime.paywall}>
        <DevControlsContext value={runtime.devControls}>
          <PurchaseFeedback />
          {children}
        </DevControlsContext>
      </PaywallContext>
    </ChatRuntimeContext>
  )
}
