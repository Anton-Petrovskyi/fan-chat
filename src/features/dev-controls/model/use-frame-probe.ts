import { useStore } from 'zustand'

import type { FrameProbeReport } from '@/shared/lib'

import { useDevControlsRuntime } from './dev-controls-context'

export type FrameProbeControl = {
  running: boolean
  /** The last finished measurement. */
  report: FrameProbeReport | null
  setRunning(running: boolean): void
}

/** Starts and stops the frame probe; the report of the last run stays until the next one ends. */
export function useFrameProbe(): FrameProbeControl {
  const { frameProbe } = useDevControlsRuntime()
  const running = useStore(frameProbe.store, (state) => state.running)
  const report = useStore(frameProbe.store, (state) => state.report)
  return {
    running,
    report,
    setRunning: (next) => void (next ? frameProbe.start() : frameProbe.stop()),
  }
}
