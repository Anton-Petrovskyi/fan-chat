import { Pressable, View } from 'react-native'

import { hitSlop, makeStyles } from '@/shared/theme'
import { AppText } from '@/shared/ui'

import { ControlLabel } from './control-label'

export type Choice<T> = { value: T; label: string }

export type ChoiceRowProps<T> = {
  title: string
  description: string
  choices: readonly Choice<T>[]
  value: T
  onChange: (value: T) => void
}

/** One of a few outcomes, as a segmented control. Each segment is a radio button for VoiceOver. */
export function ChoiceRow<T extends string | null>({
  title,
  description,
  choices,
  value,
  onChange,
}: ChoiceRowProps<T>) {
  const styles = useStyles()
  return (
    <View style={styles.row}>
      <ControlLabel title={title} description={description} />
      <View style={styles.track} accessibilityRole="radiogroup">
        {choices.map((choice) => {
          const selected = choice.value === value
          return (
            <Pressable
              key={String(choice.value)}
              accessibilityRole="radio"
              accessibilityLabel={choice.label}
              accessibilityHint={title}
              accessibilityState={{ checked: selected }}
              hitSlop={SEGMENT_SLOP}
              onPress={() => onChange(choice.value)}
              style={[styles.segment, selected && styles.selected]}>
              <AppText variant="label" tone={selected ? 'foreground' : 'secondary'} style={styles.label}>
                {choice.label}
              </AppText>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

/** Segments sit side by side, so only the vertical slop grows them to the 44pt target. */
const SEGMENT_SLOP = { top: hitSlop.control.top, bottom: hitSlop.control.bottom }

const useStyles = makeStyles((t) => ({
  row: { gap: t.spacing.sm, paddingVertical: t.spacing.md },
  track: {
    flexDirection: 'row',
    gap: t.spacing.xxs,
    padding: t.spacing.xxs,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.surfaceMuted,
  },
  segment: {
    flex: 1,
    minHeight: t.sizes.control,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: t.spacing.xs,
    paddingVertical: t.spacing.xsPlus,
    borderRadius: t.radius.md,
  },
  // The selected segment is raised, so the choice is shown by shape as well as by text color.
  selected: { backgroundColor: t.colors.surface, boxShadow: t.shadow.xs },
  label: { textAlign: 'center' },
}))
