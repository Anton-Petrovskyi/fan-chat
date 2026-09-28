import { useDevActions } from '@/features/dev-controls/model/use-dev-actions'

import { ActionRow } from './action-row'
import { ControlSection } from './control-section'

/** Both actions throw state away, so each asks first. */
export function ResetControls() {
  const { resetEverything, clearStorePurchases } = useDevActions()
  return (
    <ControlSection title={copy.title}>
      <ActionRow
        title={copy.reset.title}
        description={copy.reset.description}
        actionLabel={copy.reset.action}
        confirm={copy.reset.confirm}
        onRun={resetEverything}
        outcome={copy.reset.outcome}
      />
      <ActionRow
        title={copy.clearStore.title}
        description={copy.clearStore.description}
        actionLabel={copy.clearStore.action}
        confirm={copy.clearStore.confirm}
        onRun={clearStorePurchases}
        outcome={copy.clearStore.outcome}
      />
    </ControlSection>
  )
}

const copy = {
  title: 'Reset',
  reset: {
    title: 'Reset everything',
    description:
      'Back to a first launch: messages, access, the server and these switches. Store purchases stay, so Restore works.',
    action: 'Reset',
    confirm: {
      title: 'Reset everything?',
      message: 'Sent and waiting messages and paid access are cleared. Store purchases stay.',
      action: 'Reset',
    },
    outcome: {
      done: 'Everything is reset, as on a first launch.',
      failed: 'The reset did not finish. Try again.',
    },
  },
  clearStore: {
    title: 'Clear store purchases',
    description:
      'Empties the simulated store account, so Restore finds nothing. Access already granted stays.',
    action: 'Clear',
    confirm: {
      title: 'Clear store purchases?',
      message: 'Restore purchases will find nothing afterwards.',
      action: 'Clear',
    },
    outcome: {
      done: 'Store purchases cleared.',
      failed: 'Store purchases were not cleared. Try again.',
    },
  },
} as const
