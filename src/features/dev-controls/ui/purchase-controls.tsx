import { useDevActions } from '@/features/dev-controls/model/use-dev-actions'
import { useFaultFlags } from '@/features/dev-controls/model/use-fault-flags'
import type { FaultFlags } from '@/shared/api'
import { CONFIRMATION_DELAY_MS } from '@/shared/config'

import { ChoiceRow } from './choice-row'
import type { Choice } from './choice-row'
import { ControlSection } from './control-section'

/** The store's answer and the server's confirmation, set apart: the store saying "paid" is not access. */
export function PurchaseControls() {
  const flags = useFaultFlags()
  const { setFaults } = useDevActions()
  return (
    <ControlSection title={copy.title}>
      <ChoiceRow
        title={copy.store.title}
        description={copy.store.description}
        choices={copy.store.choices}
        value={flags.purchaseOutcome}
        onChange={(purchaseOutcome) => setFaults({ purchaseOutcome })}
      />
      <ChoiceRow
        title={copy.confirmation.title}
        description={copy.confirmation.description}
        choices={copy.confirmation.choices}
        value={flags.backendConfirmation}
        onChange={(backendConfirmation) => setFaults({ backendConfirmation })}
      />
    </ControlSection>
  )
}

const copy = {
  title: 'Purchases',
  store: {
    title: 'Store purchase',
    description: 'What the simulated store does when you tap Subscribe.',
    choices: [
      { value: 'success', label: 'Succeeds' },
      { value: 'cancel', label: 'User cancels' },
      { value: 'fail', label: 'Declined' },
    ] satisfies Choice<FaultFlags['purchaseOutcome']>[],
  },
  confirmation: {
    title: 'Server confirmation',
    description: 'Only our server grants access. Fails keeps the payment pending until you try again.',
    choices: [
      { value: 'immediate', label: 'At once' },
      { value: 'delayed', label: `After ${CONFIRMATION_DELAY_MS / 1_000} s` },
      { value: 'fail', label: 'Fails' },
    ] satisfies Choice<FaultFlags['backendConfirmation']>[],
  },
} as const
