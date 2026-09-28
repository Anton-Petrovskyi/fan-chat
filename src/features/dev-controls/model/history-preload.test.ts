import { createHistoryPreload } from './history-preload'
import type { LoadOlderPages } from './history-preload'

/** A history with `available` older pages; each page arrives on the next tick. */
function pagesOf(available: number): LoadOlderPages {
  return async (count, onPage) => {
    let loaded = 0
    while (loaded < Math.min(count, available)) {
      await Promise.resolve()
      loaded += 1
      onPage(loaded)
    }
    return loaded
  }
}

describe('createHistoryPreload', () => {
  it('shows the pages loaded so far while it runs, then how many of the target it got', async () => {
    const preload = createHistoryPreload(pagesOf(1000))
    const seen: number[] = []
    preload.store.subscribe((state) => seen.push(state.pages))

    const loaded = await preload.run(100)

    expect(loaded).toBe(100)
    expect(seen).toContain(37)
    expect(preload.store.getState()).toEqual({ status: 'done', pages: 100, target: 100 })
  })

  it('ends early at the start of the history and says how many pages it got', async () => {
    const preload = createHistoryPreload(pagesOf(40))

    await preload.run(100)

    expect(preload.store.getState()).toEqual({ status: 'done', pages: 40, target: 100 })
  })

  it('joins a run that is already loading instead of starting a second one', async () => {
    const load = jest.fn(pagesOf(1000))
    const preload = createHistoryPreload(load)

    const first = preload.run(100)
    const second = preload.run(100)

    expect(second).toBe(first)
    await first
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('keeps the pages it got and rejects when loading failed', async () => {
    const preload = createHistoryPreload(async (_, onPage) => {
      onPage(1)
      throw new Error('Network request failed')
    })

    await expect(preload.run(100)).rejects.toThrow('Network request failed')
    expect(preload.store.getState()).toEqual({ status: 'done', pages: 1, target: 100 })
  })
})
