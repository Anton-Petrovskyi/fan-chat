import { INCOMING_MESSAGE_COUNT, useDevActions } from '@/features/dev-controls/model/use-dev-actions'
import { useFaultFlags } from '@/features/dev-controls/model/use-fault-flags'
import type { FaultFlags } from '@/shared/api'

import { ActionRow } from './action-row'
import { ChoiceRow } from './choice-row'
import type { Choice } from './choice-row'
import { ControlSection } from './control-section'
import { SwitchRow } from './switch-row'

/** Everything the "keep messages safe" scenarios need: offline, a lost response, failures, the bug. */
export function NetworkControls() {
  const flags = useFaultFlags()
  const { setFaults, receiveCreatorMessages } = useDevActions()
  return (
    <ControlSection title={copy.title}>
      <SwitchRow
        title={copy.offline.title}
        description={copy.offline.description}
        value={flags.offline}
        onValueChange={(offline) => setFaults({ offline })}
      />
      <SwitchRow
        title={copy.loseResponse.title}
        description={copy.loseResponse.description}
        value={flags.dropResponseOnNextSend}
        onValueChange={(dropResponseOnNextSend) => setFaults({ dropResponseOnNextSend })}
      />
      <ChoiceRow
        title={copy.failNext.title}
        description={copy.failNext.description}
        choices={copy.failNext.choices}
        value={flags.failNextSend}
        onChange={(failNextSend) => setFaults({ failNextSend })}
      />
      <SwitchRow
        title={copy.legacyIds.title}
        description={copy.legacyIds.description}
        value={flags.legacyIdPerRetry}
        onValueChange={(legacyIdPerRetry) => setFaults({ legacyIdPerRetry })}
      />
      <ActionRow
        title={copy.receive.title}
        description={copy.receive.description}
        actionLabel={copy.receive.action}
        onRun={receiveCreatorMessages}
        outcome={copy.receive.outcome}
      />
    </ControlSection>
  )
}

const copy = {
  title: 'Network and messages',
  offline: {
    title: 'Offline',
    description: 'Nothing reaches the server. Messages wait and go out when you switch this off.',
  },
  loseResponse: {
    title: 'Lose the response of the next send',
    description: 'The server keeps the message, but the app never hears back. Turns itself off once used.',
  },
  failNext: {
    title: 'Fail the next send',
    description:
      'Server error: Retry sends it. Rejected: moderation refuses it and the text stays for editing. Used once.',
    choices: [
      { value: null, label: 'Off' },
      { value: 'recoverable', label: 'Server error' },
      { value: 'non-recoverable', label: 'Rejected' },
    ] satisfies Choice<FaultFlags['failNextSend']>[],
  },
  legacyIds: {
    title: 'New client ID per retry',
    description:
      'Brings back the duplicate bug: a retry after a lost response is stored twice. Off is the fix.',
  },
  receive: {
    title: `Receive ${INCOMING_MESSAGE_COUNT} messages from the creator`,
    description: 'While offline they wait on the server and arrive when you reconnect.',
    action: 'Receive',
    outcome: {
      done: `The creator sent ${INCOMING_MESSAGE_COUNT} messages.`,
      failed: 'The messages were not sent. Try again.',
    },
  },
} as const
