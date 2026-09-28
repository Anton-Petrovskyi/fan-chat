import { useEffect } from 'react'
import { View } from 'react-native'

import type { ErrorBoundaryProps } from 'expo-router'

import { logger } from '@/shared/lib'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Icon, Screen } from '@/shared/ui'

/**
 * Shown by Expo Router when the chat screen throws while rendering. Messages live in the outbox
 * and the server, not in the screen, so nothing is lost and "Try again" renders it afresh.
 */
export function ChatErrorFallback({ error, retry }: ErrorBoundaryProps) {
  const { colors, sizes } = useTheme()
  const styles = useStyles()

  useEffect(() => logger.error('The chat screen crashed', error), [error])

  return (
    <Screen>
      <View style={styles.body}>
        <Icon name="danger" size={sizes.icon.lg} color={colors.danger} />
        <AppText variant="title" tone="foreground" accessibilityRole="header">
          {copy.title}
        </AppText>
        <AppText tone="secondary" style={styles.text}>
          {copy.text}
        </AppText>
        <Button label={copy.retry} icon="refresh" onPress={() => void retry()} />
      </View>
    </Screen>
  )
}

const useStyles = makeStyles((t) => ({
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.md,
    padding: t.spacing.xxl,
  },
  text: { textAlign: 'center' },
}))

const copy = {
  title: 'The chat could not be shown',
  text: 'Your messages are saved on this phone and will still be sent.',
  retry: 'Try again',
} as const
