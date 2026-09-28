import { AccessibilityInfo, Alert } from 'react-native'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { DevControlsContext } from '@/features/dev-controls/model/dev-controls-context'
import type { DevStatus } from '@/features/dev-controls/model/dev-status'
import { createHistoryPreload } from '@/features/dev-controls/model/history-preload'
import { ALL_ACCESS_PRODUCT, createMockServices } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import { DEFAULT_FAULT_FLAGS } from '@/shared/api'
import { HISTORY_SIZE, PAGE_SIZE } from '@/shared/config'
import { CounterIdGenerator, createFrameProbe, systemClock } from '@/shared/lib'
import type { FrameLoop } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { DevControlsPanel } from './dev-controls-panel'

const FIRST_LAUNCH: DevStatus = {
  online: true,
  waiting: 0,
  failed: 0,
  lastSeq: 0,
  loaded: 0,
  quota: null,
  access: 'none',
  flow: 'idle',
  pendingTransactionId: null,
}

/** A thread that drew two frames 48 ms apart while the probe ran. */
const stalledThread = (): FrameLoop => ({
  start: () => {},
  stop: () => ({
    firstTimestamp: 0,
    lastTimestamp: 48,
    frames: 1,
    longFrames: 1,
    worstFrameMs: 48,
    windowStart: 0,
    windowFrames: 1,
    minWindowFps: null,
  }),
})

/** Real fault switches and mock server; the reset itself is tested in bootstrap, so it is a stub here. */
async function setup({ status = FIRST_LAUNCH, resetEverything = jest.fn(() => Promise.resolve()) } = {}) {
  const services = createMockServices({
    storage: new MemoryStorage(),
    clock: systemClock,
    ids: new CounterIdGenerator('tx'),
  })
  const { faults, serverControls } = services
  const frameProbe = createFrameProbe({ js: stalledThread(), ui: stalledThread() })
  // A history with 60 older pages: the preload stops there, short of its 100.
  const historyPreload = createHistoryPreload(async (count, onPage) => {
    const pages = Math.min(count, 60)
    for (let page = 1; page <= pages; page += 1) onPage(page)
    return pages
  })
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {})
  // React Native's jest setup already mocks it, so earlier tests' calls are still on it.
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear()
  await render(
    <DevControlsContext value={{ faults, serverControls, resetEverything, frameProbe, historyPreload }}>
      <DevControlsPanel status={status} onClose={jest.fn()} />
    </DevControlsContext>
  )
  /** Presses a button of the last native alert, as the user would. */
  const answerAlert = (text: string) =>
    act(async () =>
      alert.mock.calls
        .at(-1)?.[2]
        ?.find((button) => button.text === text)
        ?.onPress?.()
    )
  const announced = () => announce.mock.calls.map(([message]) => message)
  return { services, faults, resetEverything, answerAlert, announced }
}

const switchNamed = (name: string) => screen.getByRole('switch', { name })
const choiceNamed = (name: string) => screen.getByRole('radio', { name })

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

describe('DevControlsPanel', () => {
  it('shows the default switches on a first launch', async () => {
    await setup()

    for (const name of ['Offline', 'Lose the response of the next send', 'New client ID per retry']) {
      expect(switchNamed(name)).not.toBeChecked()
    }
    for (const name of ['Off', 'Succeeds', 'At once']) expect(choiceNamed(name)).toBeChecked()
  })

  it.each([
    ['Offline', 'offline'],
    ['Lose the response of the next send', 'dropResponseOnNextSend'],
    ['New client ID per retry', 'legacyIdPerRetry'],
  ] as const)('the "%s" switch writes %s and shows on, then off', async (name, flag) => {
    const { faults } = await setup()

    await fireEvent.press(switchNamed(name))

    expect(faults.get()[flag]).toBe(true)
    expect(switchNamed(name)).toBeChecked()
    await fireEvent.press(switchNamed(name))
    expect(faults.get()).toEqual(DEFAULT_FAULT_FLAGS)
    expect(switchNamed(name)).not.toBeChecked()
  })

  it.each([
    ['Server error', { failNextSend: 'recoverable' }],
    ['Rejected', { failNextSend: 'non-recoverable' }],
    ['User cancels', { purchaseOutcome: 'cancel' }],
    ['Declined', { purchaseOutcome: 'fail' }],
    ['After 5 s', { backendConfirmation: 'delayed' }],
    ['Fails', { backendConfirmation: 'fail' }],
  ] as const)('choosing "%s" writes %o', async (name, written) => {
    const { faults } = await setup()

    await fireEvent.press(choiceNamed(name))

    expect(faults.get()).toEqual({ ...DEFAULT_FAULT_FLAGS, ...written })
    expect(choiceNamed(name)).toBeChecked()
  })

  it('"Measure frames" runs the probe until switched off, then shows both threads', async () => {
    await setup()

    await fireEvent.press(switchNamed('Measure frames'))
    const whileRunning = screen.queryByLabelText(/^JS thread/)
    await fireEvent.press(switchNamed('Measure frames'))

    expect(whileRunning).toBeNull()
    expect(switchNamed('Measure frames')).not.toBeChecked()
    expect(screen.getByLabelText(/^JS thread: 1 over 32 ms · worst 48 ms/)).toBeVisible()
    expect(screen.getByLabelText(/^UI thread: 1 over 32 ms/)).toBeVisible()
  })

  it('"Load 100 older pages" shows its progress in the status block and says when it is done', async () => {
    const { announced } = await setup()
    const before = screen.getByLabelText('History preload: Not run')

    await fireEvent.press(screen.getByRole('button', { name: 'Load 100 older pages' }))

    expect(before).toBeTruthy()
    expect(screen.getByLabelText('History preload: 60 of 100 pages')).toBeVisible()
    expect(screen.getByText('Older pages loaded.')).toBeVisible()
    expect(announced()).toContain('Older pages loaded.')
  })

  it('one-shot switches show off by themselves once the server has used them', async () => {
    const { services } = await setup()
    await fireEvent.press(switchNamed('Lose the response of the next send'))
    await fireEvent.press(choiceNamed('Server error'))

    // The first send is refused (fail next send), the second is stored and its answer lost.
    await act(() => settle(() => services.chatApi.send({ clientId: 'c1', text: 'refused' })))
    await act(() => settle(() => services.chatApi.send({ clientId: 'c2', text: 'answer lost' })))

    expect(switchNamed('Lose the response of the next send')).not.toBeChecked()
    expect(choiceNamed('Off')).toBeChecked()
  })

  it('"Receive 4 messages" stores four creator messages even while offline, for the reconnect', async () => {
    const { services, announced } = await setup()
    await fireEvent.press(switchNamed('Offline'))

    await fireEvent.press(screen.getByRole('button', { name: 'Receive 4 messages from the creator' }))
    await act(() => jest.runAllTimersAsync())
    await fireEvent.press(switchNamed('Offline'))

    const [, recovered] = await settle(() =>
      services.chatApi.fetchSince({ afterSeq: HISTORY_SIZE, limit: PAGE_SIZE })
    )
    expect(recovered).toHaveLength(4)
    expect(screen.getByText('The creator sent 4 messages.')).toBeVisible()
    expect(announced()).toContain('The creator sent 4 messages.')
  })

  it('"Reset everything" asks first: Cancel does nothing, Reset runs it and says so', async () => {
    const { resetEverything, answerAlert, announced } = await setup()
    const button = () => screen.getByRole('button', { name: 'Reset everything' })

    await fireEvent.press(button())
    await answerAlert('Cancel')
    const callsAfterCancel = resetEverything.mock.calls.length
    await fireEvent.press(button())
    await answerAlert('Reset')

    expect(callsAfterCancel).toBe(0)
    expect(resetEverything).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Everything is reset, as on a first launch.')).toBeVisible()
    expect(announced()).toEqual(['Everything is reset, as on a first launch.'])
  })

  it('a reset that fails says so, so it can be tried again', async () => {
    const resetEverything = jest.fn(() => Promise.reject(new Error('Disk full')))
    const { answerAlert } = await setup({ resetEverything })

    await fireEvent.press(screen.getByRole('button', { name: 'Reset everything' }))
    await answerAlert('Reset')

    expect(screen.getByText('The reset did not finish. Try again.')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reset everything' })).toBeEnabled()
  })

  it('"Clear store purchases" empties the store account after confirming', async () => {
    const { services, answerAlert } = await setup()
    await settle(() => services.purchaseStore.purchase(ALL_ACCESS_PRODUCT.id))

    await fireEvent.press(screen.getByRole('button', { name: 'Clear store purchases' }))
    await answerAlert('Clear')

    const [, restored] = await settle(() => services.purchaseStore.restore())
    expect(restored).toEqual([])
    expect(screen.getByText('Store purchases cleared.')).toBeVisible()
  })

  it('reads the status it is given in words, one VoiceOver element per value', async () => {
    await setup({
      status: {
        online: false,
        waiting: 3,
        failed: 1,
        lastSeq: 50_004,
        loaded: 504,
        quota: { kind: 'limited', limit: 5, remaining: 2 },
        access: 'active',
        flow: 'confirming',
        pendingTransactionId: 'a1b2c3d4-e5f6',
      },
    })

    for (const label of [
      'Network: Offline',
      'Waiting to send: 3',
      'Failed: 1',
      'Synced up to seq: 50004',
      'Messages loaded: 504',
      'Messages left: 2 of 5',
      'Paid access: Active',
      'Purchase flow: Confirming',
      'Paid, not confirmed: a1b2c3d4',
    ]) {
      expect(screen.getByLabelText(label)).toBeVisible()
    }
  })
})
