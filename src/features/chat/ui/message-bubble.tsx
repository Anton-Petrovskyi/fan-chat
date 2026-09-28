import { View } from 'react-native'

import { CREATOR } from '@/entities/creator'
import type { DeliveryStatus as Status, SendError } from '@/entities/message'
import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

import { DeliveryStatus } from './delivery-status'
import { SEND_FAILURE_REASON } from './send-failure-copy'

export type MessageBubbleProps = {
  text: string
  isOwn: boolean
  status: Status
  timeLabel: string
  errorCode: SendError['code'] | null
  recoverable: boolean
}

/**
 * One message as the design draws it: text, then the time, plus the delivery status on the fan's
 * own messages. VoiceOver reads it as one element: who, what, when and its status.
 */
export function MessageBubble({
  text,
  isOwn,
  status,
  timeLabel,
  errorCode,
  recoverable,
}: MessageBubbleProps) {
  const styles = useStyles()
  const statusLabel = isOwn ? describeStatus(status, errorCode, recoverable) : null
  const label = [`${isOwn ? copy.you : CREATOR.name}: ${text}`, timeLabel, statusLabel]
  return (
    <View
      accessible
      accessibilityLabel={label.flatMap((part) => (part ? [asSentence(part)] : [])).join(' ')}
      style={[styles.bubble, isOwn ? styles.own : styles.creator, status === 'failed' && styles.failed]}>
      <AppText>{text}</AppText>
      <View style={styles.meta}>
        <AppText variant="caption" tone="muted">
          {timeLabel}
        </AppText>
        {isOwn ? <DeliveryStatus status={status} /> : null}
      </View>
    </View>
  )
}

/** Ends a part with a full stop unless it already ends a sentence ("Friday." stays one stop). */
function asSentence(part: string): string {
  return /[.!?…]$/.test(part) ? part : `${part}.`
}

/** Words for VoiceOver, as in the chat rule's table. */
function describeStatus(status: Status, errorCode: SendError['code'] | null, recoverable: boolean): string {
  if (status !== 'failed') return copy.status[status]
  if (recoverable || errorCode === null) return copy.failedRetry
  return `${copy.notSent} ${SEND_FAILURE_REASON[errorCode]}`
}

const useStyles = makeStyles((t) => ({
  bubble: {
    flexShrink: 1,
    maxWidth: t.sizes.bubbleMaxWidth,
    gap: t.spacing.smPlus,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius['2xl'],
  },
  own: { backgroundColor: t.colors.bubbleOwn },
  creator: { backgroundColor: t.colors.bubbleCreator },
  failed: { borderWidth: t.sizes.border, borderColor: t.colors.danger },
  meta: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
}))

const copy = {
  you: 'You',
  status: { queued: 'Waiting to send', sending: 'Sending', sent: 'Sent' },
  failedRetry: 'Failed to send. Retry available',
  notSent: 'Not sent:',
} as const
