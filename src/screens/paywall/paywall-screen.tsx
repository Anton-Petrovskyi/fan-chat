import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { router } from 'expo-router'

import { PaywallPanel } from '@/features/paywall'
import { makeStyles, useTheme } from '@/shared/theme'

/**
 * The paywall form sheet. It sizes to its content (`fitToContents`), so the root has no `flex: 1`;
 * the bottom inset keeps the last button above the home indicator.
 */
export function PaywallScreen() {
  const { spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  return (
    <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <PaywallPanel onClose={() => router.back()} />
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  root: { backgroundColor: t.colors.bg },
}))
