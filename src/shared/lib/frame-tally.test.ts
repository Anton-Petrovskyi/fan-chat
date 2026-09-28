import { countFrame, EMPTY_FRAME_TALLY, toFrameReport } from './frame-tally'

/** Frame timestamps that start at 0 and follow the given gaps, in milliseconds. */
function tallyOf(gaps: number[]) {
  let time = 0
  let tally = countFrame(EMPTY_FRAME_TALLY, time)
  for (const gap of gaps) {
    time += gap
    tally = countFrame(tally, time)
  }
  return toFrameReport(tally)
}

describe('frame tally', () => {
  it('reports 60 fps and no long frames for two smooth seconds at 60 Hz', () => {
    const report = tallyOf(Array.from({ length: 120 }, () => 1000 / 60))

    expect(report).toMatchObject({ frames: 120, longFrames: 0 })
    expect(report.seconds).toBeCloseTo(2)
    expect(report.averageFps).toBeCloseTo(60)
    expect(report.minFps).toBeCloseTo(60)
  })

  it('counts a frame over 32 ms as long and keeps the worst one', () => {
    const report = tallyOf([16, 16, 48, 16, 33, 32, 16])

    expect(report.longFrames).toBe(2)
    expect(report.worstFrameMs).toBe(48)
  })

  it('makes the slowest one-second window the minimum fps', () => {
    const smoothSecond = Array.from({ length: 100 }, () => 10)

    const report = tallyOf([...smoothSecond, 1000, ...smoothSecond])

    expect(report.minFps).toBe(1)
    expect(report.averageFps).toBeCloseTo(201 / 3)
  })

  it('has no minimum fps before a full second and no rate before a second frame', () => {
    expect(tallyOf([16, 16]).minFps).toBeNull()
    expect(tallyOf([])).toMatchObject({ frames: 0, seconds: 0, averageFps: 0, minFps: null })
  })
})
