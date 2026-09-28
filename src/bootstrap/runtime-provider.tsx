import { useEffect } from 'react'
import type { ReactNode } from 'react'

import { ChatRuntimeContext } from '@/features/chat'
import { systemClock, systemIdGenerator } from '@/shared/lib'
import { SqliteKvStorage } from '@/shared/storage'

import { createAppRuntime } from './create-app-runtime'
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

/** Gives each feature its part of the runtime and runs the chat sync engine while mounted. */
export function RuntimeProvider({ children }: RuntimeProviderProps) {
  const runtime = getAppRuntime()

  useEffect(() => {
    runtime.chat.engine.start()
    return () => runtime.chat.engine.stop()
  }, [runtime])

  return <ChatRuntimeContext value={runtime.chat}>{children}</ChatRuntimeContext>
}
