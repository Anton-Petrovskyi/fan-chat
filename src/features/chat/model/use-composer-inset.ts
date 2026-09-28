import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useTheme } from '@/shared/theme'

export type ComposerInset = {
  /** Below the composer's last line: the home indicator's inset, at least `spacing.md`. */
  bottomPadding: number
  /**
   * How much of the keyboard's height the composer does not travel. The keyboard covers the
   * home-indicator inset, so the composer keeps only `spacing.md` above it. The list uses the
   * same value, so the conversation moves exactly as far as the composer.
   */
  keyboardOffset: number
}

export function useComposerInset(): ComposerInset {
  const { spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const bottomPadding = Math.max(insets.bottom, spacing.md)
  return { bottomPadding, keyboardOffset: bottomPadding - spacing.md }
}
