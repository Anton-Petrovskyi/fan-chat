import { Pressable, Switch, View } from 'react-native'

import { makeStyles, useTheme } from '@/shared/theme'

import { ControlLabel } from './control-label'

export type SwitchRowProps = {
  title: string
  description: string
  value: boolean
  onValueChange: (value: boolean) => void
}

/**
 * The whole row is the switch: a target far above 44pt, and VoiceOver hears "<title>, switch, on"
 * (role `switch` with `checked` gets the native switch trait). The native Switch inside only
 * draws the state and never takes a touch itself, so a tap cannot toggle twice.
 */
export function SwitchRow({ title, description, value, onValueChange }: SwitchRowProps) {
  const { colors } = useTheme()
  const styles = useStyles()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={description}
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <ControlLabel title={title} description={description} />
      <View style={styles.switch} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Switch
          value={value}
          trackColor={{ false: colors.border, true: colors.accent }}
          ios_backgroundColor={colors.border}
        />
      </View>
    </Pressable>
  )
}

const useStyles = makeStyles((t) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.sizes.touchTarget,
    paddingVertical: t.spacing.md,
  },
  // Pressed feedback without motion, so reduced motion needs nothing here.
  pressed: { opacity: t.motion.pressedOpacity },
  switch: { pointerEvents: 'none' },
}))
