import { View } from 'react-native'

import { makeStyles } from '@/shared/theme'
import { AppText, Screen } from '@/shared/ui'

/** Placeholder until Chunk 5. Presented as a form sheet. */
export function DevToolsScreen() {
  const styles = useStyles()
  return (
    <Screen edges={BOTTOM_EDGE}>
      <View style={styles.content}>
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
  title: 'Developer tools',
  body: 'Failure switches and reset will appear here.',
} as const
