import { useStore } from 'zustand'

import { useDevControlsRuntime } from './dev-controls-context'
import { PRELOAD_PAGE_COUNT } from './history-preload'
import type { HistoryPreloadState } from './history-preload'

export type HistoryPreloadControl = HistoryPreloadState & {
  /** Loads `PRELOAD_PAGE_COUNT` older pages; rejects when a page did not arrive. */
  loadOlderPages(): Promise<number>
}

/** The history preload's progress, live, and the action that starts it. */
export function useHistoryPreload(): HistoryPreloadControl {
  const { historyPreload } = useDevControlsRuntime()
  const status = useStore(historyPreload.store, (state) => state.status)
  const pages = useStore(historyPreload.store, (state) => state.pages)
  const target = useStore(historyPreload.store, (state) => state.target)
  return { status, pages, target, loadOlderPages: () => historyPreload.run(PRELOAD_PAGE_COUNT) }
}
