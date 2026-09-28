import { useRef } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { KeyboardStickyView } from 'react-native-keyboard-controller'

import { useComposer } from '@/features/chat/model/use-composer'
import { useComposerInset } from '@/features/chat/model/use-composer-inset'
import { MAX_MESSAGE_LENGTH } from '@/shared/config'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Icon, IconButton } from '@/shared/ui'

import { ComposerFooter } from './composer-footer'

export type ComposerProps = {
  /** From the entitlement, passed by the screen: with access, a used-up quota does not block sending. */
  hasAccess: boolean
  onSubscribe(): void
}

/**
 * The message field, sticky above the keyboard. The draft lives here, so typing re-renders only
 * the composer. Once the free messages are used up, Send becomes Subscribe.
 */
export function Composer({ hasAccess, onSubscribe }: ComposerProps) {
  const input = useRef<TextInput>(null)
  const composer = useComposer(hasAccess, () => input.current?.focus())
  const { bottomPadding, keyboardOffset } = useComposerInset()
  const { colors, sizes } = useTheme()
  const styles = useStyles()
  const attachSlop = (sizes.touchTarget - sizes.icon.sm) / 2
  return (
    <KeyboardStickyView offset={{ opened: keyboardOffset }}>
      <View style={[styles.panel, { paddingBottom: bottomPadding }]}>
        {composer.saveFailed ? <SaveFailed /> : null}
        <View style={styles.row}>
          <View style={styles.field}>
            <Pressable
              disabled
              accessibilityRole="button"
              accessibilityLabel={copy.attach}
              accessibilityState={{ disabled: true }}
              hitSlop={attachSlop}>
              <Icon name="add-circle" variant="Bold" color={colors.textMuted} />
            </Pressable>
            <TextInput
              ref={input}
              value={composer.text}
              onChangeText={composer.setText}
              multiline
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={copy.placeholder}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={copy.input}
              style={styles.input}
            />
          </View>
          <IconButton
            icon="gift"
            variant="secondary"
            disabled
            accessibilityLabel={copy.gift}
            onPress={noop}
          />
          {composer.action === 'subscribe' ? (
            <Button
              label={copy.subscribe}
              icon="star"
              iconVariant="Bold"
              accessibilityHint={copy.subscribeHint}
              onPress={onSubscribe}
            />
          ) : (
            <IconButton
              icon="send"
              variant="primary"
              disabled={!composer.canSend}
              accessibilityLabel={copy.send}
              onPress={composer.submit}
            />
          )}
        </View>
        <ComposerFooter length={composer.text.length} quota={composer.quota} />
      </View>
    </KeyboardStickyView>
  )
}

/** The message could not be written to the device, so it was not queued; the text is back in the field. */
function SaveFailed() {
  const { colors } = useTheme()
  const styles = useStyles()
  return (
    <View style={styles.saveFailed} accessible accessibilityLiveRegion="polite">
      <Icon name="danger" color={colors.danger} />
      <AppText variant="caption" tone="secondary">
        {copy.saveFailed}
      </AppText>
    </View>
  )
}

function noop() {}

/** The field grows with the text up to this many lines, then scrolls. */
const MAX_INPUT_LINES = 5

const useStyles = makeStyles((t) => ({
  panel: {
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.lg,
    paddingTop: t.spacing.lg,
    backgroundColor: t.colors.composerBackground,
    borderTopWidth: t.sizes.hairline,
    borderTopColor: t.colors.border,
    borderTopLeftRadius: t.radius.sheet,
    borderTopRightRadius: t.radius.sheet,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.md },
  field: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    minHeight: t.sizes.control,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.md,
    borderWidth: t.sizes.border,
    borderColor: t.colors.inputBorder,
    backgroundColor: t.colors.surface,
    boxShadow: t.shadow.xs,
  },
  input: {
    ...t.typography.body,
    flex: 1,
    color: t.colors.text,
    paddingTop: t.spacing.xs,
    paddingBottom: t.spacing.xs,
    maxHeight: t.typography.body.lineHeight * MAX_INPUT_LINES + t.spacing.xs * 2,
  },
  saveFailed: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xsPlus },
}))

const copy = {
  input: 'Message',
  placeholder: 'Write a message',
  attach: 'Attach a file. Not part of this demo',
  gift: 'Send a gift. Not part of this demo',
  send: 'Send message',
  subscribe: 'Subscribe',
  subscribeHint: 'You have used your free messages. Opens the subscription',
  saveFailed: 'Your message could not be saved on this phone. Try sending it again.',
} as const
