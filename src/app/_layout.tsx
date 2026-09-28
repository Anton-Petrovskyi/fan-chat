import { Stack } from 'expo-router'

import { AppProviders, rootStackOptions, sheetOptions } from '@/bootstrap'

export default function RootLayout() {
  return (
    <AppProviders>
      <Stack screenOptions={rootStackOptions}>
        <Stack.Screen name="index" />
        <Stack.Screen name="paywall" options={sheetOptions} />
        <Stack.Screen name="dev-tools" options={sheetOptions} />
      </Stack>
    </AppProviders>
  )
}
