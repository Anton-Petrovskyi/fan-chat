import { TextInput, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { router } from 'expo-router'

import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, IconButton, Screen } from '@/shared/ui'

/** Placeholder until Chunk 3: the design's first header row, both sheets, a keyboard-sticky input. */
export function ChatScreen() {
  const { colors, spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  const bottomPadding = Math.max(insets.bottom, spacing.lg)

  return (
    <Screen edges={TOP_EDGE}>
      <View style={styles.header}>
        <IconButton icon="arrow-left" accessibilityLabel={copy.back} onPress={noop} disabled />
        <AppText variant="bodyStrong" tone="foreground" accessibilityRole="header" style={styles.title}>
          {copy.title}
        </AppText>
        <IconButton
          icon="star"
          iconVariant="Bold"
          variant="secondary"
          accessibilityLabel={copy.openPaywall}
          onPress={() => router.push('/paywall')}
        />
        <IconButton
          icon="more-vertical"
          accessibilityLabel={copy.openDevTools}
          onPress={() => router.push('/dev-tools')}
        />
      </View>
      <View style={styles.body}>
        <AppText tone="muted">{copy.placeholder}</AppText>
      </View>
      <KeyboardStickyView offset={{ opened: bottomPadding - spacing.sm }}>
        <View style={[styles.composer, { paddingBottom: bottomPadding }]}>
          <TextInput
            accessibilityLabel={copy.inputLabel}
            placeholder={copy.inputPlaceholder}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
          />
        </View>
      </KeyboardStickyView>
    </Screen>
  )
}

const TOP_EDGE = ['top'] as const

function noop() {}

const useStyles = makeStyles((t) => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    minHeight: t.sizes.headerRow,
    paddingHorizontal: t.spacing.lg,
    paddingBottom: t.spacing.md,
    borderBottomWidth: t.sizes.hairline,
    borderBottomColor: t.colors.border,
  },
  title: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.spacing.xxl },
  composer: {
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    backgroundColor: t.colors.composerBackground,
    borderTopWidth: t.sizes.hairline,
    borderTopColor: t.colors.border,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
  },
  input: {
    ...t.typography.body,
    minHeight: t.sizes.control,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: t.sizes.border,
    borderColor: t.colors.inputBorder,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
  },
}))

const copy = {
  back: 'Back',
  title: 'Chat with',
  openPaywall: 'Open subscription',
  openDevTools: 'Open developer tools',
  placeholder: 'The conversation will appear here.',
  inputLabel: 'Message',
  inputPlaceholder: 'Write a message',
} as const
