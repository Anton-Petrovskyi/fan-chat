import { ActivityIndicator, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import type { DeliveryStatus as Status } from '@/entities/message'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme, type ColorToken } from '@/shared/theme'
import { AppText, Icon, type IconName } from '@/shared/ui'

export type DeliveryStatusProps = {
  status: Status
}

/**
 * The fan's own message: a clock while it waits, a spinner while it is on its way, a check once
 * the server has it, a warning when it failed. Waiting, sending and failed also say it in words;
 * the sent check is the quiet default. The bubble speaks the status to VoiceOver.
 */
export function DeliveryStatus({ status }: DeliveryStatusProps) {
  const { colors, motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  return (
    <Animated.View
      key={status}
      entering={reducedMotion ? undefined : FadeIn.duration(motion.duration.fast)}
      style={styles.row}>
      <View style={styles.glyph}>
        {status === 'sending' ? (
          <ActivityIndicator size="small" color={colors.textSecondary} style={styles.spinner} />
        ) : (
          <Icon name={GLYPH[status].icon} color={colors[GLYPH[status].color]} />
        )}
      </View>
      {status === 'sent' ? null : (
        <AppText variant="caption" tone="secondary">
          {copy[status]}
        </AppText>
      )}
    </Animated.View>
  )
}

const GLYPH = {
  queued: { icon: 'clock', color: 'textSecondary' },
  sent: { icon: 'tick-circle', color: 'accent' },
  failed: { icon: 'danger', color: 'danger' },
} as const satisfies Record<Exclude<Status, 'sending'>, { icon: IconName; color: ColorToken }>

/** iOS draws the small activity indicator 20pt wide; it is scaled into the 16pt icon box. */
const SMALL_INDICATOR_SIZE = 20

const useStyles = makeStyles((t) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  glyph: {
    width: t.sizes.icon.sm,
    height: t.sizes.icon.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: { transform: [{ scale: t.sizes.icon.sm / SMALL_INDICATOR_SIZE }] },
}))

const copy = {
  queued: 'Waiting to send',
  sending: 'Sending…',
  failed: 'Not sent',
} as const
