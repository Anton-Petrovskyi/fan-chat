import { Text, type TextProps } from 'react-native'

import { makeStyles, type TypographyVariant } from '@/shared/theme'

export type AppTextTone = keyof ReturnType<typeof useToneStyles>

export type AppTextProps = TextProps & {
  variant?: TypographyVariant
  tone?: AppTextTone
}

/** The only text component. Geist faces, token colors, scales with the system font size. */
export function AppText({ variant = 'body', tone = 'default', style, ...rest }: AppTextProps) {
  const variantStyles = useVariantStyles()
  const toneStyles = useToneStyles()
  return <Text {...rest} style={[variantStyles[variant], toneStyles[tone], style]} />
}

const useVariantStyles = makeStyles((t) => t.typography)

const useToneStyles = makeStyles((t) => ({
  default: { color: t.colors.text },
  foreground: { color: t.colors.foreground },
  strong: { color: t.colors.textStrong },
  secondary: { color: t.colors.textSecondary },
  muted: { color: t.colors.textMuted },
  accent: { color: t.colors.accent },
  accentStrong: { color: t.colors.accentStrong },
  onAccent: { color: t.colors.textOnAccent },
  success: { color: t.colors.success },
  warning: { color: t.colors.warning },
  danger: { color: t.colors.danger },
}))
