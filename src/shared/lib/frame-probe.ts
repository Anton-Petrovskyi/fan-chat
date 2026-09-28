import { runOnUISync, scheduleOnUI } from 'react-native-worklets'

import { createStore, type StoreApi } from 'zustand/vanilla'

import { countFrame, EMPTY_FRAME_TALLY, toFrameReport } from './frame-tally'
import type { FrameReport, FrameTally } from './frame-tally'
import { logger } from './logger'

/** One thread's frame loop: counts frames from `start` until `stop`. */
export type FrameLoop = {
  start(): void
  stop(): FrameTally
}

export type FrameScheduler = {
  request(callback: (timestamp: number) => void): number
  cancel(handle: number): void
}

export type FrameProbeReport = { js: FrameReport; ui: FrameReport }

export type FrameProbeState = {
  running: boolean
  /** The last finished measurement. */
  report: FrameProbeReport | null
}

/**
 * Developer instrument for the performance runs, switched from the dev-tools sheet. It works in a
 * Release build, where the logger is silent, so the report is also kept in `store` for the sheet.
 *
 * What it sees: a thread that is late for a frame. JS: gaps between `requestAnimationFrame`
 * callbacks on the JS thread. UI: gaps in the worklets UI runtime's frame loop on the main thread.
 * What it does not see: GPU or render-server hitches, and anything a real phone would add.
 */
export type FrameProbe = {
  store: StoreApi<FrameProbeState>
  start(): void
  /** Ends the measurement and returns its report; `null` when it was not running. */
  stop(): FrameProbeReport | null
}

export function createFrameProbe(loops: { js: FrameLoop; ui: FrameLoop }): FrameProbe {
  const store = createStore<FrameProbeState>(() => ({ running: false, report: null }))
  return {
    store,
    start() {
      if (store.getState().running) return
      loops.js.start()
      loops.ui.start()
      store.setState({ running: true })
    },
    stop() {
      if (!store.getState().running) return null
      const report = { js: toFrameReport(loops.js.stop()), ui: toFrameReport(loops.ui.stop()) }
      store.setState({ running: false, report })
      logger.info('Frame probe', report)
      return report
    },
  }
}

/** Counts `requestAnimationFrame` callbacks on the thread that runs React: the JS thread. */
export function createJsFrameLoop(scheduler: FrameScheduler): FrameLoop {
  let tally = EMPTY_FRAME_TALLY
  let handle: number | null = null
  const onFrame = (timestamp: number) => {
    tally = countFrame(tally, timestamp)
    handle = scheduler.request(onFrame)
  }
  return {
    start() {
      tally = EMPTY_FRAME_TALLY
      handle = scheduler.request(onFrame)
    },
    stop() {
      if (handle !== null) scheduler.cancel(handle)
      handle = null
      return tally
    },
  }
}

type UiProbeState = { running: boolean; tally: FrameTally }

declare global {
  /** Lives on the UI runtime only, between `start` and `stop` of the UI frame loop. */
  var __frameProbeUi: UiProbeState | undefined
}

/**
 * Counts frames of the worklets UI runtime's loop, which the display link drives on the main
 * thread. Not unit tested: Jest has no UI runtime. Checked on the simulator.
 */
const uiFrameLoop: FrameLoop = {
  start() {
    scheduleOnUI(() => {
      'worklet'
      const probe: UiProbeState = { running: true, tally: EMPTY_FRAME_TALLY }
      globalThis.__frameProbeUi = probe
      const onFrame = (timestamp: number) => {
        if (!probe.running) return
        probe.tally = countFrame(probe.tally, timestamp)
        requestAnimationFrame(onFrame)
      }
      requestAnimationFrame(onFrame)
    })
  },
  stop() {
    return runOnUISync(() => {
      'worklet'
      const probe = globalThis.__frameProbeUi
      if (probe === undefined) return EMPTY_FRAME_TALLY
      probe.running = false
      globalThis.__frameProbeUi = undefined
      return probe.tally
    })
  },
}

const jsScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
}

export const frameProbe = createFrameProbe({ js: createJsFrameLoop(jsScheduler), ui: uiFrameLoop })
