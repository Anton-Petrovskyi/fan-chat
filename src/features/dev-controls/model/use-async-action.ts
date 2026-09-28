import { useRef, useState } from 'react'
import { AccessibilityInfo } from 'react-native'

import { logger, tryCatch } from '@/shared/lib'

export type AsyncActionStatus = 'idle' | 'running' | 'done' | 'failed'

export type AsyncAction = {
  status: AsyncActionStatus
  /** Ignored while the action runs. */
  run(): void
}

/** What VoiceOver hears when the action ends; the same words are shown under the button. */
export type AsyncActionOutcome = { done: string; failed: string }

/** Runs one developer action at a time and keeps how it ended, for the busy button and the line under it. */
export function useAsyncAction(task: () => Promise<unknown>, outcome: AsyncActionOutcome): AsyncAction {
  const [status, setStatus] = useState<AsyncActionStatus>('idle')
  const running = useRef(false)

  const run = async () => {
    if (running.current) return
    running.current = true
    setStatus('running')
    const [error] = await tryCatch(task)
    running.current = false
    if (error) logger.warn('A developer action failed', error)
    setStatus(error ? 'failed' : 'done')
    AccessibilityInfo.announceForAccessibility(error ? outcome.failed : outcome.done)
  }

  return { status, run: () => void run() }
}
