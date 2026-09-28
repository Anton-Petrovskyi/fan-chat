import { memo } from 'react'
import { View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'

import { CREATOR } from '@/entities/creator'
import type { MessageRowModel } from '@/features/chat/lib/message-row'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme } from '@/shared/theme'
import { Avatar } from '@/shared/ui'

import { FailedMessageActions } from './failed-message-actions'
import { MessageBubble } from './message-bubble'

export type MessageRowProps = MessageRowModel & {
  /** The list key: a new message's views are keyed by it, so its entrance plays in a recycled cell. */
  rowKey: string
  onRetry(clientId: string): void
  onEdit(clientId: string): void
  onDiscard(clientId: string): void
  onSubscribe(): void
}

/**
 * A received message sits beside the creator's avatar; the fan's own sits on the right. A message
 * written or received a moment ago rises in from the bottom unless motion is reduced.
 */
export const MessageRow = memo(function MessageRow(props: MessageRowProps) {
  const { rowKey, clientId, isOwn, status, errorCode, recoverable, isNew } = props
  const { motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  return (
    <Animated.View
      key={isNew ? rowKey : SETTLED_KEY}
      entering={isNew && !reducedMotion ? FadeInDown.duration(motion.duration.base) : undefined}
      style={styles.row}>
      <View style={isOwn ? styles.own : styles.received}>
        {isOwn ? null : <Avatar name={CREATOR.name} source={CREATOR.avatar} />}
        <MessageBubble
          text={props.text}
          isOwn={isOwn}
          status={status}
          timeLabel={props.timeLabel}
          errorCode={errorCode}
          recoverable={recoverable}
        />
      </View>
      {status === 'failed' && clientId !== null && errorCode !== null ? (
        <FailedMessageActions
          clientId={clientId}
          errorCode={errorCode}
          recoverable={recoverable}
          onRetry={props.onRetry}
          onEdit={props.onEdit}
          onDiscard={props.onDiscard}
          onSubscribe={props.onSubscribe}
        />
      ) : null}
    </Animated.View>
  )
})

/** Rows that are not new share one key, so scrolling through history never remounts them. */
const SETTLED_KEY = 'settled'

const useStyles = makeStyles((t) => ({
  row: { paddingTop: t.spacing.xxl, paddingHorizontal: t.spacing.lg },
  own: { alignItems: 'flex-end' },
  received: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.md },
}))
