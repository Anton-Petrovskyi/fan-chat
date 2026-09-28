import { View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import type { SendError } from '@/entities/message'
import { getFailedMessageAction } from '@/features/chat/lib/failed-message'
import type { FailedMessageAction } from '@/features/chat/lib/failed-message'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, type IconName, type IconVariant } from '@/shared/ui'

import { SEND_FAILURE_REASON } from './send-failure-copy'

export type FailedMessageActionsProps = {
  clientId: string
  errorCode: SendError['code']
  recoverable: boolean
  onRetry(clientId: string): void
  onEdit(clientId: string): void
  onDiscard(clientId: string): void
  onSubscribe(): void
}

/**
 * Under a failed bubble: why it was not sent, the one action that helps (Retry, Subscribe or Edit)
 * and Discard. The text stays in the bubble until the user decides.
 */
export function FailedMessageActions(props: FailedMessageActionsProps) {
  const { clientId, errorCode, recoverable, onDiscard } = props
  const { motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  const action = getFailedMessageAction({ code: errorCode, recoverable })
  const main = MAIN_ACTION[action]
  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeIn.duration(motion.duration.base)}
      style={styles.box}>
      <AppText
        variant="caption"
        tone="secondary"
        accessibilityHint={`${copy.codeHint} ${errorCode}`}
        style={styles.reason}>
        {SEND_FAILURE_REASON[errorCode]}
      </AppText>
      <View style={styles.buttons}>
        <Button
          label={main.label}
          icon={main.icon}
          iconVariant={main.iconVariant}
          variant="soft"
          accessibilityHint={main.hint}
          onPress={() => runAction(action, props)}
        />
        <Button
          label={copy.discard}
          icon="trash"
          variant="ghost"
          accessibilityHint={copy.discardHint}
          onPress={() => onDiscard(clientId)}
        />
      </View>
    </Animated.View>
  )
}

function runAction(action: FailedMessageAction, props: FailedMessageActionsProps): void {
  if (action === 'subscribe') return props.onSubscribe()
  if (action === 'edit') return props.onEdit(props.clientId)
  props.onRetry(props.clientId)
}

type MainAction = { label: string; icon: IconName; iconVariant?: IconVariant; hint: string }

const MAIN_ACTION: Record<FailedMessageAction, MainAction> = {
  retry: { label: 'Retry', icon: 'refresh', hint: 'Sends the same message again' },
  subscribe: {
    label: 'Subscribe',
    icon: 'star',
    iconVariant: 'Bold',
    hint: 'Opens the subscription. The message is sent once your access is confirmed',
  },
  edit: { label: 'Edit', icon: 'edit', hint: 'Puts the text back in the message field' },
}

const useStyles = makeStyles((t) => ({
  box: { alignItems: 'flex-end', gap: t.spacing.xs, paddingTop: t.spacing.sm },
  reason: { textAlign: 'right', maxWidth: t.sizes.bubbleMaxWidth },
  buttons: { flexDirection: 'row', gap: t.spacing.sm },
}))

const copy = {
  discard: 'Discard',
  discardHint: 'Deletes this message. It was not sent',
  codeHint: 'Error code',
} as const
