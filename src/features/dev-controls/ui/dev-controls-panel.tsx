import { View } from 'react-native'

import type { DevStatus } from '@/features/dev-controls/model/dev-status'
import { makeStyles } from '@/shared/theme'
import { AppText, IconButton, Pill } from '@/shared/ui'

import { NetworkControls } from './network-controls'
import { PerformanceControls } from './performance-controls'
import { PurchaseControls } from './purchase-controls'
import { ResetControls } from './reset-controls'
import { StatusBlock } from './status-block'

export type DevControlsPanelProps = {
  /** Read by the screen from the chat and paywall features. */
  status: DevStatus
  onClose: () => void
}

/**
 * The developer tools sheet's content: live status on top, then every failure switch, reset, and
 * the performance setup and probe.
 * It does not scroll by itself; the screen puts it in the sheet's scroll view.
 */
export function DevControlsPanel({ status, onClose }: DevControlsPanelProps) {
  const styles = useStyles()
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <View style={styles.topBar}>
          {/* Pill aligns itself to the top; the wrapper centers it against the close button. */}
          <View>
            <Pill label={copy.simulated} icon="setting" />
          </View>
          <IconButton icon="close-circle" accessibilityLabel={copy.close} onPress={onClose} />
        </View>
        <View style={styles.hero}>
          <AppText variant="headline" tone="foreground" accessibilityRole="header">
            {copy.title}
          </AppText>
          <AppText tone="secondary">{copy.subtitle}</AppText>
        </View>
      </View>
      <StatusBlock status={status} />
      <NetworkControls />
      <PurchaseControls />
      <ResetControls />
      {/* Last on purpose: scrolled to the end, "Measure frames" is always at the same point for the perf flows. */}
      <PerformanceControls />
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.xxl },
  header: { gap: t.spacing.sm },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { gap: t.spacing.xs },
}))

const copy = {
  simulated: 'Simulated backend',
  close: 'Close',
  title: 'Developer tools',
  subtitle: 'Break things on purpose and watch the chat and the paywall recover. Changes apply at once.',
} as const
