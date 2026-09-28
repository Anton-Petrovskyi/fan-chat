import { ActivityIndicator } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme, type ColorToken } from '@/shared/theme'

import { AppText, type AppTextTone } from './app-text'
import { Icon, type IconName, type IconVariant } from './icon'
import { PressableScale } from './pressable-scale'

type ButtonVariant = 'primary' | 'soft' | 'ghost'
type ButtonSize = 'control' | 'large'
type Foreground = { text: AppTextTone; icon: ColorToken }

export type ButtonProps = {
  label: string
  onPress: () => void
  variant?: ButtonVariant
  /** `control`: the design's 36pt button, grown to 44pt by hit slop. `large`: a full-width 44pt call to action. */
  size?: ButtonSize
  icon?: IconName
  iconVariant?: IconVariant
  disabled?: boolean
  /** Work in progress: a spinner takes the icon's place, VoiceOver hears "busy", presses are ignored. */
  busy?: boolean
  /** Drawn like a disabled button but still pressable: something is waiting, a press shows what. */
  muted?: boolean
  /** Defaults to the visible label. */
  accessibilityLabel?: string
  accessibilityHint?: string
}

/** `inactive` is disabled, busy or muted: shown with color, never opacity (PressableScale owns opacity). */
const FOREGROUND = {
  primary: {
    active: { text: 'onAccent', icon: 'textOnAccent' },
    inactive: { text: 'accentStrong', icon: 'accentStrong' },
  },
  soft: {
    active: { text: 'accent', icon: 'accent' },
    inactive: { text: 'secondary', icon: 'textSecondary' },
  },
  ghost: { active: { text: 'accent', icon: 'accent' }, inactive: { text: 'muted', icon: 'textMuted' } },
} as const satisfies Record<ButtonVariant, Record<'active' | 'inactive', Foreground>>

/** Labelled button from the design (the header's "Fan in All Access"). A new label fades in. */
export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'control',
  icon,
  iconVariant,
  disabled = false,
  busy = false,
  muted = false,
  accessibilityLabel,
  accessibilityHint,
}: ButtonProps) {
  const { colors, hitSlop, motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  const inactive = disabled || busy
  const looksInactive = inactive || muted
  const foreground = FOREGROUND[variant][looksInactive ? 'inactive' : 'active']
  const surface = looksInactive ? INACTIVE_SURFACE[variant] : variant
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy }}
      disabled={inactive}
      hitSlop={size === 'control' ? hitSlop.control : undefined}
      onPress={onPress}
      style={[styles.base, styles[size], styles[surface]]}>
      <Animated.View
        key={label}
        entering={reducedMotion ? undefined : FadeIn.duration(motion.duration.fast)}
        style={styles.content}>
        {busy ? (
          <ActivityIndicator size="small" color={colors[foreground.icon]} />
        ) : icon ? (
          <Icon name={icon} variant={iconVariant} color={colors[foreground.icon]} />
        ) : null}
        <AppText variant="bodyStrong" tone={foreground.text}>
          {label}
        </AppText>
      </Animated.View>
    </PressableScale>
  )
}

const INACTIVE_SURFACE = {
  primary: 'primaryInactive',
  soft: 'softInactive',
  ghost: 'ghost',
} as const satisfies Record<ButtonVariant, string>

const useStyles = makeStyles((t) => ({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.lg,
  },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: t.spacing.sm },
  control: { minHeight: t.sizes.control, paddingVertical: t.spacing.sm },
  large: { alignSelf: 'stretch', minHeight: t.sizes.touchTarget, paddingVertical: t.spacing.smPlus },
  primary: {
    backgroundColor: t.colors.accent,
    borderWidth: t.sizes.border,
    borderColor: t.colors.accent,
    boxShadow: t.shadow.insetXs,
  },
  primaryInactive: {
    backgroundColor: t.colors.accentSoft,
    borderWidth: t.sizes.border,
    borderColor: t.colors.accentSoft,
  },
  soft: { backgroundColor: t.colors.accentSoft, boxShadow: t.shadow.insetXs },
  softInactive: { backgroundColor: t.colors.surfaceMuted },
  ghost: {},
}))
