import { View } from 'react-native'

import type { EntitlementFlow } from '@/entities/entitlement'
import type { MessageQuota } from '@/entities/message'
import type { DevStatus } from '@/features/dev-controls/model/dev-status'
import type { HistoryPreloadState } from '@/features/dev-controls/model/history-preload'
import { useHistoryPreload } from '@/features/dev-controls/model/use-history-preload'
import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type StatusBlockProps = {
  status: DevStatus
}

/** What the app holds right now, read-only. It follows every switch live, so a scenario can be checked here. */
export function StatusBlock({ status }: StatusBlockProps) {
  const preload = useHistoryPreload()
  const styles = useStyles()
  const cells = [
    [copy.network, status.online ? copy.online : copy.offline],
    [copy.waiting, String(status.waiting)],
    [copy.failed, String(status.failed)],
    [copy.lastSeq, status.lastSeq === 0 ? copy.notLoaded : String(status.lastSeq)],
    [copy.loaded, String(status.loaded)],
    [copy.preload, copy.preloadValue(preload)],
    [copy.quota, copy.quotaValue(status.quota)],
    [copy.access, status.access === 'active' ? copy.active : copy.none],
    [copy.flow, copy.flows[status.flow]],
    [
      copy.pending,
      status.pendingTransactionId === null ? copy.none : copy.shortId(status.pendingTransactionId),
    ],
  ] as const
  return (
    <View style={styles.root}>
      <AppText variant="title" tone="foreground" accessibilityRole="header">
        {copy.title}
      </AppText>
      <View style={styles.grid}>
        {cells.map(([label, value]) => (
          <View key={label} style={styles.cell} accessible accessibilityLabel={copy.cell(label, value)}>
            <AppText variant="caption" tone="secondary">
              {label}
            </AppText>
            <AppText variant="bodyStrong" tone="foreground">
              {value}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  root: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.xl,
    backgroundColor: t.colors.surfaceMuted,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: t.spacing.md },
  cell: { width: '50%', gap: t.spacing.xxs, paddingRight: t.spacing.sm },
}))

const copy = {
  title: 'Right now',
  cell: (label: string, value: string) => `${label}: ${value}`,
  network: 'Network',
  online: 'Online',
  offline: 'Offline',
  waiting: 'Waiting to send',
  failed: 'Failed',
  lastSeq: 'Synced up to seq',
  notLoaded: 'Nothing yet',
  loaded: 'Messages loaded',
  preload: 'History preload',
  preloadValue: ({ status, pages, target }: HistoryPreloadState) => {
    if (status === 'idle') return 'Not run'
    return `${pages} of ${target} pages${status === 'loading' ? '…' : ''}`
  },
  quota: 'Messages left',
  quotaValue: (quota: MessageQuota | null) => {
    if (quota === null) return 'Not known yet'
    return quota.kind === 'unlimited' ? 'Unlimited' : `${quota.remaining} of ${quota.limit}`
  },
  access: 'Paid access',
  active: 'Active',
  none: 'None',
  flow: 'Purchase flow',
  flows: {
    idle: 'Idle',
    purchasing: 'Purchasing',
    confirming: 'Confirming',
    restoring: 'Restoring',
  } satisfies Record<EntitlementFlow, string>,
  pending: 'Paid, not confirmed',
  /** Enough of a transaction id to tell two apart. */
  shortId: (id: string) => id.slice(0, 8),
} as const
