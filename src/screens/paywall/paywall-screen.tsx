import { View } from 'react-native'

import { makeStyles } from '@/shared/theme'
import { AppText, Pill, Screen } from '@/shared/ui'

/** Placeholder until Chunk 4. Presented as a form sheet. */
export function PaywallScreen() {
  const styles = useStyles()
  return (
    <Screen edges={BOTTOM_EDGE}>
      <View style={styles.content}>
        <Pill label={copy.badge} icon="info-circle" />
        <AppText variant="title" tone="foreground" accessibilityRole="header">
          {copy.title}
        </AppText>
        <AppText tone="muted">{copy.body}</AppText>
      </View>
    </Screen>
  )
}

const BOTTOM_EDGE = ['bottom'] as const

const useStyles = makeStyles((t) => ({
  content: { gap: t.spacing.md, padding: t.spacing.xxl },
}))

const copy = {
  badge: 'Simulated billing',
  title: 'All Access',
  body: 'Subscription options will appear here.',
} as const
