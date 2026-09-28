import type { ChatApi } from '@/shared/api'
import { PAGE_SIZE } from '@/shared/config'
import { logger, tryCatch } from '@/shared/lib'

import type { ConnectionStore } from './connection-store'
import type { ThreadStore } from './thread-store'

export type Pagination = {
  /** Loads the page before the oldest loaded message. A call while one is loading joins it. */
  loadOlder(): Promise<void>
  /**
   * Developer setup for the performance runs: up to `count` older pages, one after another. Stops
   * early at the start of the history or when a page does not arrive (offline, an error).
   * Resolves with the number of pages loaded; `onPage` hears the count after each one.
   */
  loadOlderPages(count: number, onPage?: (loaded: number) => void): Promise<number>
}

export type PaginationDeps = {
  chatApi: ChatApi
  thread: ThreadStore
  connection: ConnectionStore
}

/** Older history for the list's `onStartReached`, by seq, one page at a time. */
export function createPagination({ chatApi, thread, connection }: PaginationDeps): Pagination {
  let inFlight: Promise<void> | null = null

  const load = async (beforeSeq: number) => {
    thread.getState().setLoadingOlder(true)
    const [error, page] = await tryCatch(() => chatApi.fetchPage({ beforeSeq, limit: PAGE_SIZE }))
    if (error) {
      thread.getState().setLoadingOlder(false)
      return logger.warn('Could not load older messages; scrolling up again retries', error)
    }
    await thread.getState().receiveOlderPage(page, PAGE_SIZE)
  }

  const loadOlder = () => {
    if (inFlight) return inFlight
    const { hasMoreOlder, messages } = thread.getState()
    // Before the first page there is nothing to page from; offline the request can only fail.
    if (!hasMoreOlder || messages.length === 0 || !connection.getState().online) return Promise.resolve()
    inFlight = load(messages[0].seq).finally(() => {
      inFlight = null
    })
    return inFlight
  }

  const loadOlderPages = async (count: number, onPage?: (loaded: number) => void) => {
    let loaded = 0
    while (loaded < count && thread.getState().hasMoreOlder) {
      const before = thread.getState().messages.length
      await loadOlder()
      if (thread.getState().messages.length === before) break
      loaded += 1
      onPage?.(loaded)
    }
    return loaded
  }

  return { loadOlder, loadOlderPages }
}
