/** A frame that takes longer than this is "long": at 60 Hz two frames were missed, at 120 Hz three. */
export const LONG_FRAME_MS = 32

/** Frame rate is also reported per window of this length; the slowest window is the "min FPS". */
const FPS_WINDOW_MS = 1000

/**
 * Running counts over frame timestamps. Plain data and a pure update, so it can live on the UI
 * runtime as well as on the JS thread. No assumption about the refresh rate (60 or 120 Hz).
 */
export type FrameTally = {
  firstTimestamp: number | null
  lastTimestamp: number | null
  /** Intervals between two frames, i.e. frames after the first. */
  frames: number
  longFrames: number
  worstFrameMs: number
  windowStart: number
  windowFrames: number
  minWindowFps: number | null
}

export type FrameReport = {
  seconds: number
  frames: number
  longFrames: number
  worstFrameMs: number
  averageFps: number
  /** The slowest full one-second window; `null` when the probe ran for less than a second. */
  minFps: number | null
}

export const EMPTY_FRAME_TALLY: FrameTally = {
  firstTimestamp: null,
  lastTimestamp: null,
  frames: 0,
  longFrames: 0,
  worstFrameMs: 0,
  windowStart: 0,
  windowFrames: 0,
  minWindowFps: null,
}

/** Adds one frame, stamped in milliseconds. Runs on the UI runtime too, hence the directive. */
export function countFrame(tally: FrameTally, timestamp: number): FrameTally {
  'worklet'
  if (tally.lastTimestamp === null) {
    return { ...tally, firstTimestamp: timestamp, lastTimestamp: timestamp, windowStart: timestamp }
  }
  const gap = timestamp - tally.lastTimestamp
  const next: FrameTally = {
    ...tally,
    lastTimestamp: timestamp,
    frames: tally.frames + 1,
    longFrames: tally.longFrames + (gap > LONG_FRAME_MS ? 1 : 0),
    worstFrameMs: Math.max(tally.worstFrameMs, gap),
    windowFrames: tally.windowFrames + 1,
  }
  const windowMs = timestamp - tally.windowStart
  if (windowMs < FPS_WINDOW_MS) return next
  const fps = (next.windowFrames * 1000) / windowMs
  const minWindowFps = tally.minWindowFps === null ? fps : Math.min(tally.minWindowFps, fps)
  return { ...next, windowStart: timestamp, windowFrames: 0, minWindowFps }
}

export function toFrameReport(tally: FrameTally): FrameReport {
  const elapsedMs =
    tally.firstTimestamp === null || tally.lastTimestamp === null
      ? 0
      : tally.lastTimestamp - tally.firstTimestamp
  return {
    seconds: elapsedMs / 1000,
    frames: tally.frames,
    longFrames: tally.longFrames,
    worstFrameMs: tally.worstFrameMs,
    averageFps: elapsedMs > 0 ? (tally.frames * 1000) / elapsedMs : 0,
    minFps: tally.minWindowFps,
  }
}
