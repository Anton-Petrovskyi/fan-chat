import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'

import { useConnectivity } from '@/features/chat/model/use-connectivity'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Icon } from '@/shared/ui'

/**
 * Floats over the top of the conversation while the app is offline, so the list does not jump
 * when it comes and goes. Says what happens to messages, not only that the network is gone.
 */
export function OfflineBanner() {
  const online = useConnectivity()
  const { colors, motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  if (online) return null
  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInUp.duration(motion.duration.base)}
      exiting={reducedMotion ? undefined : FadeOutUp.duration(motion.duration.fast)}
      accessible
      accessibilityLabel={copy.label}
      style={styles.banner}>
      <Icon name="cloud-cross" color={colors.warning} />
      <AppText style={styles.text}>{copy.text}</AppText>
    </Animated.View>
  )
}

const useStyles = makeStyles((t) => ({
  banner: {
    position: 'absolute',
    top: t.spacing.sm,
    left: t.spacing.lg,
    right: t.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.smPlus,
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.warningSoft,
    boxShadow: t.shadow.xs,
  },
  text: { flex: 1 },
}))

const copy = {
  text: 'You’re offline. Messages will send when you reconnect.',
  label: 'You are offline. Messages will send when you reconnect',
} as const
