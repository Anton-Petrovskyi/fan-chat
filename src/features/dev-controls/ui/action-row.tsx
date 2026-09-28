import { Alert, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'

import { useAsyncAction } from '@/features/dev-controls/model/use-async-action'
import type { AsyncActionOutcome } from '@/features/dev-controls/model/use-async-action'
import { useReducedMotion } from '@/shared/hooks'
import { makeStyles, useTheme } from '@/shared/theme'
import { AppText, Button, Icon } from '@/shared/ui'

import { ControlLabel } from './control-label'

/** Asked first, as the native alert, for actions that throw state away. */
export type ConfirmStep = { title: string; message: string; action: string }

export type ActionRowProps = {
  title: string
  description: string
  /** A short verb on the button ("Reset"). VoiceOver hears the title, which contains it. */
  actionLabel: string
  onRun: () => Promise<unknown>
  /** Shown under the button and spoken to VoiceOver when the action ends. */
  outcome: AsyncActionOutcome
  confirm?: ConfirmStep
}

/** A one-off action: busy while it runs, then one line saying how it ended. */
export function ActionRow({ title, description, actionLabel, onRun, outcome, confirm }: ActionRowProps) {
  const action = useAsyncAction(onRun, outcome)
  const styles = useStyles()
  const handlePress = () => (confirm ? askFirst(confirm, action.run) : action.run())
  const ended = action.status === 'done' || action.status === 'failed'
  return (
    <View style={styles.row}>
      <View style={styles.main}>
        {/* The button carries the title and the description for VoiceOver. */}
        <View
          style={styles.label}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <ControlLabel title={title} description={description} />
        </View>
        <Button
          label={actionLabel}
          variant="soft"
          busy={action.status === 'running'}
          accessibilityLabel={title}
          accessibilityHint={description}
          onPress={handlePress}
        />
      </View>
      {ended ? (
        <Outcome
          ok={action.status === 'done'}
          text={action.status === 'done' ? outcome.done : outcome.failed}
        />
      ) : null}
    </View>
  )
}

function askFirst({ title, message, action }: ConfirmStep, run: () => void): void {
  Alert.alert(title, message, [
    { text: copy.cancel, style: 'cancel' },
    { text: action, style: 'destructive', onPress: run },
  ])
}

type OutcomeProps = { ok: boolean; text: string }

/** Icon and words together, so the result is never told by color alone. */
function Outcome({ ok, text }: OutcomeProps) {
  const { colors, motion } = useTheme()
  const reducedMotion = useReducedMotion()
  const styles = useStyles()
  return (
    <Animated.View
      key={text}
      entering={reducedMotion ? undefined : FadeIn.duration(motion.duration.base)}
      style={styles.outcome}>
      <Icon name={ok ? 'tick-circle' : 'danger'} color={ok ? colors.success : colors.danger} />
      <AppText variant="caption" tone="secondary" style={styles.outcomeText}>
        {text}
      </AppText>
    </Animated.View>
  )
}

const useStyles = makeStyles((t) => ({
  row: { gap: t.spacing.sm, paddingVertical: t.spacing.md },
  main: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  label: { flexGrow: 1, flexShrink: 1 },
  outcome: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xsPlus },
  outcomeText: { flexShrink: 1 },
}))

const copy = {
  cancel: 'Cancel',
} as const
