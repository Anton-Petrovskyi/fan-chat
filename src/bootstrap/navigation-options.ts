import type { NativeStackNavigationOptions } from 'expo-router'

import { theme } from '@/shared/theme'

/** Screens draw their own header, so the native one is off. */
export const rootStackOptions: NativeStackNavigationOptions = {
  headerShown: false,
  contentStyle: { backgroundColor: theme.colors.bg },
}

/** Paywall and dev tools: native iOS form sheet with a grabber; slides from the bottom on Android. */
export const sheetOptions: NativeStackNavigationOptions = {
  presentation: 'formSheet',
  animation: 'slide_from_bottom',
  sheetGrabberVisible: true,
  sheetAllowedDetents: [0.6, 1],
  sheetCornerRadius: theme.radius.sheet,
  contentStyle: { backgroundColor: theme.colors.bg },
}

/** The paywall sheet is exactly as tall as its content, so the offer never hides below the fold. */
export const paywallSheetOptions: NativeStackNavigationOptions = {
  ...sheetOptions,
  sheetAllowedDetents: 'fitToContents',
}
