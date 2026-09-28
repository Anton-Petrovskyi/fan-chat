import { ScrollView } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { router } from 'expo-router'

import type { Entitlement } from '@/entities/entitlement'
import { useConnectivity, useSendMessage, useSyncStatus } from '@/features/chat'
import { DevControlsPanel } from '@/features/dev-controls'
import { useEntitlement } from '@/features/paywall'
import { makeStyles, useTheme } from '@/shared/theme'

/**
 * The developer tools form sheet. The status block needs the chat and the paywall, which the
 * dev-controls feature may not import, so the screen reads them and passes them down.
 * The scroll view is the route's root view on purpose: react-native-screens sizes a form sheet's
 * scroll view only when it is a direct child of the sheet; one level deeper it is drawn out of sight.
 */
export function DevToolsScreen() {
  const online = useConnectivity()
  const { waiting, failed, lastSeq, loaded } = useSyncStatus()
  const { quota } = useSendMessage()
  const access = useEntitlement(selectAccessKind)
  const flow = useEntitlement(selectFlow)
  const pendingTransactionId = useEntitlement(selectPendingTransactionId)
  const status = { online, waiting, failed, lastSeq, loaded, quota, access, flow, pendingTransactionId }
  const { spacing } = useTheme()
  const insets = useSafeAreaInsets()
  const styles = useStyles()
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <DevControlsPanel status={status} onClose={() => router.back()} />
    </ScrollView>
  )
}

const selectAccessKind = (entitlement: Entitlement) => entitlement.access.kind
const selectFlow = (entitlement: Entitlement) => entitlement.flow
const selectPendingTransactionId = (entitlement: Entitlement) => entitlement.pendingTransactionId

const useStyles = makeStyles((t) => ({
  root: { backgroundColor: t.colors.bg },
  content: { paddingHorizontal: t.spacing.lg, paddingTop: t.spacing.lg },
}))
