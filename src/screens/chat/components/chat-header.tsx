import { View } from 'react-native'

import { CREATOR } from '@/entities/creator'
import type { AccessBadge } from '@/features/paywall'
import { makeStyles } from '@/shared/theme'
import { AppText, Avatar, Button, IconButton } from '@/shared/ui'

export type ChatHeaderProps = {
  access: AccessBadge
  /** The access button: the offer, the payment waiting for confirmation, or the subscription. */
  onOpenPaywall(): void
  onOpenDevTools(): void
}

/**
 * The design's two header rows: back, "Chat with" and the menu; then the creator and the access
 * button ("Fan in All Access" when subscribed, "Subscribe" when not, "Confirming access…" muted
 * while a payment waits for the backend). The menu opens the developer tools; the back arrow has
 * nowhere to go in this one-screen demo.
 */
export function ChatHeader({ access, onOpenPaywall, onOpenDevTools }: ChatHeaderProps) {
  const styles = useStyles()
  const button = ACCESS_BUTTON[access]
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
          label={button.label}
          icon="star"
          iconVariant="Bold"
          variant="soft"
          muted={access === 'confirming'}
          accessibilityHint={button.hint}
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
} as const

const ACCESS_BUTTON: Record<AccessBadge, { label: string; hint: string }> = {
  subscribe: { label: 'Subscribe', hint: 'Opens the subscription offer' },
  confirming: {
    label: 'Confirming access…',
    hint: 'Your payment went through and waits for confirmation. Shows the details',
  },
  active: { label: 'Fan in All Access', hint: 'Shows your subscription' },
}
