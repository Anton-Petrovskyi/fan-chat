import type { ReactNode } from 'react'
import { StyleSheet } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { KeyboardProvider } from 'react-native-keyboard-controller'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, useFonts } from '@expo-google-fonts/geist'

import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'

import { logger } from '@/shared/lib'
import { fontFamily } from '@/shared/theme'

import { RuntimeProvider } from './runtime-provider'

// Keep the native splash up until fonts are ready, so there is no flash of the system font.
SplashScreen.preventAutoHideAsync().catch((error: unknown) =>
  logger.warn('Splash screen stayed visible', error)
)

// Registered under the family names the typography tokens use.
const APP_FONTS = {
  [fontFamily.regular]: Geist_400Regular,
  [fontFamily.medium]: Geist_500Medium,
  [fontFamily.semibold]: Geist_600SemiBold,
}

export type AppProvidersProps = {
  children: ReactNode
}

/** Root providers: gestures, safe areas, keyboard, fonts, and the app runtime (services, stores, sync). */
export function AppProviders({ children }: AppProvidersProps) {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS)
  if (!fontsLoaded && !fontError) return null

  const handleFirstLayout = () => {
    if (fontError) logger.warn('Fonts failed to load; falling back to the system font', fontError)
    SplashScreen.hide()
  }

  return (
    <GestureHandlerRootView style={styles.root} onLayout={handleFirstLayout}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <StatusBar style="dark" />
          <RuntimeProvider>{children}</RuntimeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
})
