import { View } from 'react-native'

import { makeStyles, useTheme, type ColorToken } from '@/shared/theme'

import { AppText, type AppTextTone } from './app-text'
import { Icon, type IconName, type IconVariant } from './icon'

type PillTone = 'accent' | 'neutral'

export type PillProps = {
  label: string
  icon?: IconName
  iconVariant?: IconVariant
  tone?: PillTone
}

const FOREGROUND = {
  accent: { text: 'accentStrong', icon: 'accentStrong' },
  neutral: { text: 'secondary', icon: 'textSecondary' },
} as const satisfies Record<PillTone, { text: AppTextTone; icon: ColorToken }>

/** Small, non-interactive status chip ("Simulated billing", "Free"). The label is always visible. */
export function Pill({ label, icon, iconVariant, tone = 'neutral' }: PillProps) {
  const { colors } = useTheme()
  const styles = useStyles()
  const foreground = FOREGROUND[tone]
  return (
    <View style={[styles.base, styles[tone]]}>
      {icon ? <Icon name={icon} variant={iconVariant} color={colors[foreground.icon]} /> : null}
      <AppText variant="label" tone={foreground.text}>
        {label}
      </AppText>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.smPlus,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.md,
  },
  accent: { backgroundColor: t.colors.accentSoft },
  neutral: { backgroundColor: t.colors.surfaceMuted },
}))
