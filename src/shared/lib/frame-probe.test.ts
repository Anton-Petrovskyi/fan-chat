import { createFrameProbe, createJsFrameLoop } from './frame-probe'
import type { FrameLoop, FrameScheduler } from './frame-probe'
import { countFrame, EMPTY_FRAME_TALLY } from './frame-tally'

/** Frames arrive only when the test calls `frame(timestamp)`. */
function fakeScheduler() {
  let pending: ((timestamp: number) => void) | null = null
  const scheduler: FrameScheduler = {
    request(callback) {
      pending = callback
      return 1
    },
    cancel() {
      pending = null
    },
  }
  const frame = (timestamp: number) => {
    const callback = pending
    pending = null
    callback?.(timestamp)
  }
  return { scheduler, frame, isWaiting: () => pending !== null }
}

/** A loop that saw two frames 50 ms apart: one long frame. */
function fixedLoop(): FrameLoop {
  return { start: jest.fn(), stop: () => countFrame(countFrame(EMPTY_FRAME_TALLY, 0), 50) }
}

describe('createJsFrameLoop', () => {
  it('counts every frame between start and stop, then stops asking for frames', () => {
    const { scheduler, frame, isWaiting } = fakeScheduler()
    const loop = createJsFrameLoop(scheduler)

    loop.start()
    for (const time of [0, 16, 33, 90]) frame(time)
    const tally = loop.stop()

    expect(tally).toMatchObject({ frames: 3, longFrames: 1, worstFrameMs: 57 })
    expect(isWaiting()).toBe(false)
  })

  it('starts from zero on the next run', () => {
    const { scheduler, frame } = fakeScheduler()
    const loop = createJsFrameLoop(scheduler)
    loop.start()
    for (const time of [0, 100]) frame(time)
    loop.stop()

    loop.start()
    for (const time of [200, 216]) frame(time)

    expect(loop.stop()).toMatchObject({ frames: 1, longFrames: 0 })
  })
})

describe('createFrameProbe', () => {
  it('keeps the report of both threads after stop, for the dev-tools sheet', () => {
    const probe = createFrameProbe({ js: fixedLoop(), ui: fixedLoop() })

    probe.start()
    const running = probe.store.getState().running
    const report = probe.stop()

    expect(running).toBe(true)
    expect(report?.js).toMatchObject({ frames: 1, longFrames: 1, worstFrameMs: 50 })
    expect(probe.store.getState()).toEqual({ running: false, report })
  })

  it('ignores a second start and a stop when not running', () => {
    const js = fixedLoop()
    const probe = createFrameProbe({ js, ui: fixedLoop() })

    const early = probe.stop()
    probe.start()
    probe.start()

    expect(early).toBeNull()
    expect(js.start).toHaveBeenCalledTimes(1)
  })
})
