import { createStore, type StoreApi } from 'zustand/vanilla'

import { tryCatch } from '@/shared/lib'

/** How many older pages "Load older pages" asks for: 100 pages of 50, about 5,000 messages. */
export const PRELOAD_PAGE_COUNT = 100

export type HistoryPreloadState = {
  status: 'idle' | 'loading' | 'done'
  /** Pages loaded by the current or the last run. */
  pages: number
  /** Pages asked for. */
  target: number
}

/** The chat's pagination, handed over by bootstrap: this feature may not import the chat. */
export type LoadOlderPages = (count: number, onPage: (loaded: number) => void) => Promise<number>

export type HistoryPreload = {
  store: StoreApi<HistoryPreloadState>
  /** Loads up to `pages` older pages; a call while one runs joins it. Resolves with the pages loaded. */
  run(pages: number): Promise<number>
}

/**
 * Setup for the performance runs at a large history, not part of the measured sequence. Progress
 * lives in a store, so it survives closing the sheet while the pages load.
 */
export function createHistoryPreload(loadOlderPages: LoadOlderPages): HistoryPreload {
  const store = createStore<HistoryPreloadState>(() => ({ status: 'idle', pages: 0, target: 0 }))
  let running: Promise<number> | null = null

  const load = async (target: number) => {
    store.setState({ status: 'loading', pages: 0, target })
    const [error, pages] = await tryCatch(() =>
      loadOlderPages(target, (loaded) => store.setState({ pages: loaded }))
    )
    store.setState((state) => ({ status: 'done', pages: pages ?? state.pages }))
    if (error) throw error
    return pages
  }

  return {
    store,
    run(pages) {
      running ??= load(pages).finally(() => {
        running = null
      })
      return running
    },
  }
}
