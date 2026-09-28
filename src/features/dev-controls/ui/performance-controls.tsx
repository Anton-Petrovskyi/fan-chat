import { View } from 'react-native'

import { formatFrameReport } from '@/features/dev-controls/lib/frame-report'
import { PRELOAD_PAGE_COUNT } from '@/features/dev-controls/model/history-preload'
import { useFrameProbe } from '@/features/dev-controls/model/use-frame-probe'
import { useHistoryPreload } from '@/features/dev-controls/model/use-history-preload'
import type { FrameProbeReport } from '@/shared/lib'
import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

import { ActionRow } from './action-row'
import { ControlSection } from './control-section'
import { SwitchRow } from './switch-row'

/**
 * Setup and instrument for the measured scroll-and-type runs: a large history loaded up front, and
 * the frame probe, whose last report stays readable here.
 */
export function PerformanceControls() {
  const { running, report, setRunning } = useFrameProbe()
  const { loadOlderPages } = useHistoryPreload()
  return (
    <ControlSection title={copy.title}>
      <ActionRow
        title={copy.preload.title}
        description={copy.preload.description}
        actionLabel={copy.preload.action}
        onRun={loadOlderPages}
        outcome={copy.preload.outcome}
      />
      <SwitchRow
        title={copy.probe.title}
        description={copy.probe.description}
        value={running}
        onValueChange={setRunning}
      />
      {report ? <FrameReportLines report={report} /> : null}
    </ControlSection>
  )
}

type FrameReportLinesProps = { report: FrameProbeReport }

function FrameReportLines({ report }: FrameReportLinesProps) {
  const styles = useStyles()
  const lines = [
    [copy.js, formatFrameReport(report.js)],
    [copy.ui, formatFrameReport(report.ui)],
  ] as const
  return (
    <View style={styles.report}>
      {lines.map(([thread, line]) => (
        <View key={thread} accessible accessibilityLabel={`${thread}: ${line}`}>
          <AppText variant="caption" tone="secondary">
            {thread}
          </AppText>
          <AppText variant="label" tone="foreground">
            {line}
          </AppText>
        </View>
      ))}
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  report: { gap: t.spacing.sm, paddingVertical: t.spacing.md },
}))

const copy = {
  title: 'Performance',
  preload: {
    title: `Load ${PRELOAD_PAGE_COUNT} older pages`,
    description:
      'Setup for measuring at a large history: pages back one after another, about 5,000 messages. Progress is in Right now.',
    action: 'Load',
    outcome: {
      done: 'Older pages loaded.',
      failed: 'Loading stopped: a page did not arrive. Try again.',
    },
  },
  probe: {
    title: 'Measure frames',
    description:
      'Counts frames that take over 32 ms on the JS thread and on the UI thread until you switch it off. Not GPU time; a simulator is not a phone.',
  },
  js: 'JS thread',
  ui: 'UI thread',
} as const
