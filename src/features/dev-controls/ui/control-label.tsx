import { View } from 'react-native'

import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type ControlLabelProps = {
  title: string
  /** One plain line on what will happen, not the flag's name. */
  description: string
}

/** A control's name and what it does. Grows beside a switch or a button and wraps with large text. */
export function ControlLabel({ title, description }: ControlLabelProps) {
  const styles = useStyles()
  return (
    <View style={styles.root}>
      <AppText variant="bodyStrong" tone="foreground">
        {title}
      </AppText>
      <AppText variant="caption" tone="secondary">
        {description}
      </AppText>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  root: { flexGrow: 1, flexShrink: 1, gap: t.spacing.xxs },
}))
