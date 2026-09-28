import type { ChatApi } from '@/shared/api'
import { PAGE_SIZE } from '@/shared/config'
import { logger, tryCatch } from '@/shared/lib'

import type { ConnectionStore } from './connection-store'
import type { ThreadStore } from './thread-store'

export type Pagination = {
  /** Loads the page before the oldest loaded message. A call while one is loading joins it. */
  loadOlder(): Promise<void>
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

  return {
    loadOlder() {
      if (inFlight) return inFlight
      const { hasMoreOlder, messages } = thread.getState()
      // Before the first page there is nothing to page from; offline the request can only fail.
      if (!hasMoreOlder || messages.length === 0 || !connection.getState().online) return Promise.resolve()
      inFlight = load(messages[0].seq).finally(() => {
        inFlight = null
      })
      return inFlight
    },
  }
}
