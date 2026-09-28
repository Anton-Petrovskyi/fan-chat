import { ActivityIndicator, View } from 'react-native'

import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Icon } from '@/shared/ui'

export type ThreadPlaceholderProps = {
  online: boolean
}

/**
 * Shown only before the conversation has ever loaded (a first launch). Later launches draw the
 * cached conversation at once, offline too.
 */
export function ThreadPlaceholder({ online }: ThreadPlaceholderProps) {
  const { colors, sizes } = useTheme()
  const styles = useStyles()
  return (
    <View style={styles.box} accessible accessibilityLiveRegion="polite">
      {online ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : (
        <Icon name="cloud-cross" size={sizes.icon.lg} color={colors.textSecondary} />
      )}
      <AppText tone="secondary" style={styles.text}>
        {online ? copy.loading : copy.offline}
      </AppText>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  box: {
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.xxl,
    paddingVertical: t.spacing.xxl,
  },
  text: { textAlign: 'center' },
}))

const copy = {
  loading: 'Loading the conversation…',
  offline: 'You are offline. The conversation loads when you reconnect.',
} as const
