import { makeStyles, useTheme, type ColorToken } from '@/shared/theme'

import { Icon, type IconName, type IconVariant } from './icon'
import { PressableScale } from './pressable-scale'

type IconButtonVariant = 'ghost' | 'primary' | 'secondary'

export type IconButtonProps = {
  icon: IconName
  iconVariant?: IconVariant
  /** Required: an icon alone says nothing to VoiceOver. */
  accessibilityLabel: string
  accessibilityHint?: string
  onPress: () => void
  variant?: IconButtonVariant
  disabled?: boolean
}

const ICON_COLOR = {
  ghost: 'foreground',
  primary: 'textOnAccent',
  secondary: 'accentSecondary',
} as const satisfies Record<IconButtonVariant, ColorToken>

/** Icon-only button from the design: 36pt visual, 44pt touch target through hit slop. */
export function IconButton({
  icon,
  iconVariant,
  accessibilityLabel,
  accessibilityHint,
  onPress,
  variant = 'ghost',
  disabled = false,
}: IconButtonProps) {
  const { colors, hitSlop } = useTheme()
  const styles = useStyles()
  // Disabled is shown with colors, not opacity: PressableScale animates opacity under reduced motion.
  const surface = disabled && variant !== 'ghost' ? styles.disabled : styles[variant]
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={hitSlop.control}
      onPress={onPress}
      style={[styles.base, surface]}>
      <Icon
        name={icon}
        variant={iconVariant}
        color={disabled ? colors.textMuted : colors[ICON_COLOR[variant]]}
      />
    </PressableScale>
  )
}

const useStyles = makeStyles((t) => ({
  base: {
    width: t.sizes.control,
    height: t.sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: t.radius.lg,
  },
  ghost: {},
  primary: {
    backgroundColor: t.colors.accent,
    borderWidth: t.sizes.border,
    borderColor: t.colors.accent,
    boxShadow: t.shadow.insetXs,
  },
  secondary: { backgroundColor: t.colors.surfaceMuted, boxShadow: t.shadow.insetXsSecondary },
  disabled: { backgroundColor: t.colors.surfaceMuted },
}))
