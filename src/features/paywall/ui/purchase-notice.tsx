import Animated, { FadeIn } from 'react-native-reanimated'

import type { PurchaseNoticeKind } from '@/features/paywall/lib/purchase-status'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme, type ColorToken } from '@/shared/theme'
import { AppText, Icon, type IconName } from '@/shared/ui'

export type PurchaseNoticeProps = {
  kind: PurchaseNoticeKind
}

type NoticeTone = 'progress' | 'neutral' | 'warning' | 'danger'

/** Icon and tint per notice. Cancelling is the user's choice: neutral, like "nothing to restore". */
const LOOK = {
  confirming: { icon: 'clock', tone: 'progress' },
  cancelled: { icon: 'info-circle', tone: 'neutral' },
  'nothing-to-restore': { icon: 'info-circle', tone: 'neutral' },
  unreachable: { icon: 'clock', tone: 'warning' },
  failed: { icon: 'danger', tone: 'danger' },
  rejected: { icon: 'danger', tone: 'danger' },
} as const satisfies Record<PurchaseNoticeKind, { icon: IconName; tone: NoticeTone }>

/** Text on the tint uses the body color (AA); the icon carries the tone, so color is never alone. */
const ICON_COLOR = {
  progress: 'accent',
  neutral: 'textSecondary',
  warning: 'warning',
  danger: 'danger',
} as const satisfies Record<NoticeTone, ColorToken>

/** One line under the product that says what happened and what to do next. Fades in when it changes. */
export function PurchaseNotice({ kind }: PurchaseNoticeProps) {
  const { colors, motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  const { icon, tone } = LOOK[kind]
  return (
    <Animated.View
      key={kind}
      entering={reducedMotion ? undefined : FadeIn.duration(motion.duration.base)}
      style={[styles.box, styles[tone]]}>
      <Icon name={icon} color={colors[ICON_COLOR[tone]]} />
      <AppText tone="default" style={styles.text}>
        {copy[kind]}
      </AppText>
    </Animated.View>
  )
}

const useStyles = makeStyles((t) => ({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.smPlus,
    borderRadius: t.radius.xl,
  },
  text: { flex: 1 },
  progress: { backgroundColor: t.colors.accentSoft },
  neutral: { backgroundColor: t.colors.surfaceMuted },
  warning: { backgroundColor: t.colors.warningSoft },
  danger: { backgroundColor: t.colors.dangerSoft },
}))

const copy = {
  confirming: 'Payment received. Your access starts when our server confirms it.',
  cancelled: 'Purchase cancelled. You were not charged.',
  failed: 'The purchase did not go through and you were not charged. Try again.',
  rejected:
    'We could not verify this purchase, so your access has not changed. If you were charged, contact support.',
  unreachable: 'Paid, but we could not confirm your access yet. Nothing is lost: try again.',
  'nothing-to-restore': 'No earlier purchase to restore on this account.',
} as const satisfies Record<PurchaseNoticeKind, string>
