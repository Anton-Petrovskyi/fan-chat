import { Children, Fragment, type ReactNode } from 'react'
import { View } from 'react-native'

import { makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

export type ControlSectionProps = {
  title: string
  children: ReactNode
}

/** A heading and a card of controls divided by hairlines, like a settings group. */
export function ControlSection({ title, children }: ControlSectionProps) {
  const styles = useStyles()
  // The rows are a fixed list written out by the caller, so their position is a stable key.
  const rows = Children.toArray(children)
  return (
    <View style={styles.root}>
      <AppText variant="title" tone="foreground" accessibilityRole="header">
        {title}
      </AppText>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <View style={styles.divider} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  )
}

const useStyles = makeStyles((t) => ({
  root: { gap: t.spacing.sm },
  card: {
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.xl,
    borderWidth: t.sizes.border,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
  },
  divider: { height: t.sizes.hairline, backgroundColor: t.colors.border },
}))
