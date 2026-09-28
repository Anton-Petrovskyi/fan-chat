import { memo } from 'react'

import { formatDayDate, getDayRelation } from '@/features/chat/lib/time-labels'
import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type DaySeparatorProps = {
  /** `YYYY-MM-DD`, local. */
  dayKey: string
  /** Today's key, from the list, so the row itself reads no clock. */
  todayKey: string
}

/** "Today" above the first message of a day, as in the design; older days get their date. */
export const DaySeparator = memo(function DaySeparator({ dayKey, todayKey }: DaySeparatorProps) {
  const styles = useStyles()
  const relation = getDayRelation(dayKey, todayKey)
  const label =
    relation === 'today' || relation === 'yesterday'
      ? copy[relation]
      : formatDayDate(dayKey, relation === 'earlier')
  return (
    <AppText variant="caption" tone="secondary" accessibilityRole="header" style={styles.label}>
      {label}
    </AppText>
  )
})

const useStyles = makeStyles((t) => ({
  label: { paddingTop: t.spacing.xxl, paddingHorizontal: t.spacing.lg, textAlign: 'center' },
}))

const copy = {
  today: 'Today',
  yesterday: 'Yesterday',
} as const
