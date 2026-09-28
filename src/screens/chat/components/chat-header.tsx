import { View } from 'react-native'

import { CREATOR } from '@/entities/creator'
import { makeStyles } from '@/shared/theme'
import { AppText, Avatar, Button, IconButton } from '@/shared/ui'

export type ChatHeaderProps = {
  hasAccess: boolean
  /** The access button: the offer when not subscribed, the subscription when subscribed. */
  onOpenPaywall(): void
  onOpenDevTools(): void
}

/**
 * The design's two header rows: back, "Chat with" and the menu; then the creator and the access
 * button ("Fan in All Access" when subscribed, "Subscribe" when not). The menu opens the developer
 * tools; the back arrow has nowhere to go in this one-screen demo.
 */
export function ChatHeader({ hasAccess, onOpenPaywall, onOpenDevTools }: ChatHeaderProps) {
  const styles = useStyles()
  return (
    <View style={styles.header}>
      <View style={styles.row}>
        <View style={styles.back}>
          <IconButton icon="arrow-left" accessibilityLabel={copy.back} onPress={noop} disabled />
        </View>
        <AppText variant="bodyStrong" tone="foreground" accessibilityRole="header" style={styles.title}>
          {copy.title}
        </AppText>
        <IconButton icon="more-vertical" accessibilityLabel={copy.devTools} onPress={onOpenDevTools} />
      </View>
      <View style={styles.row}>
        <View style={styles.creator} accessible accessibilityLabel={`${CREATOR.name}, ${CREATOR.handle}`}>
          <Avatar name={CREATOR.name} source={CREATOR.avatar} />
          <View style={styles.names}>
            <AppText variant="title" tone="strong" numberOfLines={1}>
              {CREATOR.name}
            </AppText>
            <AppText variant="caption" tone="accent" numberOfLines={1}>
              {CREATOR.handle}
            </AppText>
          </View>
        </View>
        <Button
          label={hasAccess ? copy.subscribed : copy.subscribe}
          icon="star"
          iconVariant="Bold"
          variant="soft"
          accessibilityHint={hasAccess ? copy.subscribedHint : copy.subscribeHint}
          onPress={onOpenPaywall}
        />
      </View>
    </View>
  )
}

function noop() {}

const useStyles = makeStyles((t) => ({
  header: {
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
    borderBottomWidth: t.sizes.hairline,
    borderBottomColor: t.colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs, minHeight: t.sizes.headerRow },
  // The arrow's glyph lines up with the avatar below, as in the design; the button keeps its size.
  back: { marginStart: -(t.sizes.control - t.sizes.icon.sm) / 2 },
  title: { flex: 1 },
  creator: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  names: { flexShrink: 1, gap: t.spacing.xxs },
}))

const copy = {
  back: 'Back',
  title: 'Chat with',
  devTools: 'Developer tools',
  subscribe: 'Subscribe',
  subscribeHint: 'Opens the subscription offer',
  subscribed: 'Fan in All Access',
  subscribedHint: 'Shows your subscription',
} as const
