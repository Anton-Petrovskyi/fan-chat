import { formatFrameReport } from './frame-report'

describe('formatFrameReport', () => {
  it('lists long frames, the worst frame, min and average fps, and the frame count', () => {
    const line = formatFrameReport({
      seconds: 21.04,
      frames: 1234,
      longFrames: 3,
      worstFrameMs: 48.4,
      averageFps: 58.66,
      minFps: 41.2,
    })

    expect(line).toBe('3 over 32 ms · worst 48 ms · min 41 fps · avg 58.7 fps · 1234 frames in 21.0 s')
  })

  it('says n/a for the minimum when the run was shorter than a second', () => {
    const line = formatFrameReport({
      seconds: 0.5,
      frames: 30,
      longFrames: 0,
      worstFrameMs: 17,
      averageFps: 60,
      minFps: null,
    })

    expect(line).toContain('min n/a fps')
  })
})
