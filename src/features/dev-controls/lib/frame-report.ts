import type { FrameReport } from '@/shared/lib'
import { LONG_FRAME_MS } from '@/shared/lib'

/** One line per thread, the numbers the performance table needs, in the order it lists them. */
export function formatFrameReport(report: FrameReport): string {
  const minFps = report.minFps === null ? 'n/a' : report.minFps.toFixed(0)
  return [
    `${report.longFrames} over ${LONG_FRAME_MS} ms`,
    `worst ${report.worstFrameMs.toFixed(0)} ms`,
    `min ${minFps} fps`,
    `avg ${report.averageFps.toFixed(1)} fps`,
    `${report.frames} frames in ${report.seconds.toFixed(1)} s`,
  ].join(' · ')
}
