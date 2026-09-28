import { ActivityIndicator, View } from 'react-native'

import { CREATOR } from '@/entities/creator'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type HistoryEdgeProps = {
  loading: boolean
  /** The oldest message is loaded: there is nothing above it. */
  reachedStart: boolean
}

/** Above the oldest loaded message: a spinner while the page before loads, or where the chat began. */
export function HistoryEdge({ loading, reachedStart }: HistoryEdgeProps) {
  const { colors } = useTheme()
  const styles = useStyles()
  if (!loading && !reachedStart) return null
  return (
    <View style={styles.edge} accessible accessibilityLiveRegion="polite">
      {loading ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
      <AppText variant="caption" tone="secondary">
        {loading ? copy.loading : `${copy.start} ${CREATOR.name}`}
      </AppText>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  edge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.sm,
    paddingTop: t.spacing.lg,
  },
}))

const copy = {
  loading: 'Loading earlier messages…',
  start: 'This is the start of your conversation with',
} as const
