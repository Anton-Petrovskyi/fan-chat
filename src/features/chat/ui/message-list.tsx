import { useRef } from 'react'

import { FlashList } from '@shopify/flash-list'
import type { FlashListRef, ListRenderItemInfo } from '@shopify/flash-list'

import { CURRENT_FAN_ID } from '@/entities/creator'
import { getThreadItemKey, isOwnMessage } from '@/entities/message'
import type { ThreadItem } from '@/entities/message'
import { toMessageRow } from '@/features/chat/lib/message-row'
import { toDayKey } from '@/features/chat/lib/thread-items'
import { useChatThread } from '@/features/chat/model/use-chat-thread'
import { useConnectivity } from '@/features/chat/model/use-connectivity'
import { useLoadOlder } from '@/features/chat/model/use-load-older'
import { useMessageActions } from '@/features/chat/model/use-message-actions'
import { useOnEnqueue } from '@/features/chat/model/use-on-enqueue'
import { useReducedMotion } from '@/shared/hooks'
import { systemClock } from '@/shared/lib'
import { makeStyles } from '@/shared/theme'

import { ChatScrollView } from './chat-scroll-view'
import { DaySeparator } from './day-separator'
import { HistoryEdge } from './history-edge'
import { MessageRow } from './message-row'
import { ThreadPlaceholder } from './thread-placeholder'

export type MessageListProps = {
  /** "Subscribe" on a message refused for the quota. The chat never imports the paywall. */
  onSubscribe(): void
}

/**
 * The conversation, newest at the bottom. Older pages load as the user nears the top and keep the
 * visible messages in place. An incoming message scrolls into view only when the user is near the
 * bottom; the user's own message always does, wherever they had scrolled to.
 */
export function MessageList({ onSubscribe }: MessageListProps) {
  const list = useRef<FlashListRef<ThreadItem>>(null)
  const reducedMotion = useReducedMotion()
  useOnEnqueue(() => list.current?.scrollToEnd({ animated: !reducedMotion }))
  const items = useChatThread()
  const { loadOlder, isLoadingOlder, hasMoreOlder } = useLoadOlder()
  const { retry, discard, edit } = useMessageActions()
  const online = useConnectivity()
  const styles = useStyles()

  const renderItem = ({ item }: ListRenderItemInfo<ThreadItem>) => {
    const now = systemClock.now()
    if (item.kind === 'day') return <DaySeparator dayKey={item.dayKey} todayKey={toDayKey(now)} />
    return (
      <MessageRow
        rowKey={getThreadItemKey(item)}
        {...toMessageRow(item.message, CURRENT_FAN_ID, now)}
        onRetry={retry}
        onEdit={edit}
        onDiscard={discard}
        onSubscribe={onSubscribe}
      />
    )
  }

  return (
    <FlashList
      ref={list}
      data={items}
      renderItem={renderItem}
      keyExtractor={getThreadItemKey}
      getItemType={getItemType}
      maintainVisibleContentPosition={KEEP_POSITION}
      onStartReached={loadOlder}
      onStartReachedThreshold={OLDER_PAGE_THRESHOLD}
      renderScrollComponent={ChatScrollView}
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <HistoryEdge loading={isLoadingOlder} reachedStart={!hasMoreOlder && items.length > 0} />
      }
      ListEmptyComponent={<ThreadPlaceholder online={online} />}
      contentContainerStyle={styles.content}
    />
  )
}

/** Separate recycling pools, so a cell never flips between a day row and a bubble or between sides. */
function getItemType(item: ThreadItem): string {
  if (item.kind === 'day') return 'day'
  return isOwnMessage(item.message, CURRENT_FAN_ID) ? 'message-own' : 'message-creator'
}

const KEEP_POSITION = { startRenderingFromBottom: true, autoscrollToBottomThreshold: 0.2 } as const

/** The page before is requested once half a screen of history is left above. */
const OLDER_PAGE_THRESHOLD = 0.5

const useStyles = makeStyles((t) => ({
  content: { paddingBottom: t.spacing.xxl },
}))
