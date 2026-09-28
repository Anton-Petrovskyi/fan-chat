import { fireEvent, render, screen } from '@testing-library/react-native'

import type { SendError } from '@/entities/message'
import { API_ERROR_RECOVERABLE } from '@/shared/api'

import { FailedMessageActions } from './failed-message-actions'

async function setup(code: SendError['code']) {
  const handlers = { onRetry: jest.fn(), onEdit: jest.fn(), onDiscard: jest.fn(), onSubscribe: jest.fn() }
  const recoverable = code === 'NETWORK' || API_ERROR_RECOVERABLE[code]
  await render(
    <FailedMessageActions clientId="c-1" errorCode={code} recoverable={recoverable} {...handlers} />
  )
  return handlers
}

describe('FailedMessageActions', () => {
  it.each([
    ['NETWORK', 'Retry', 'The connection dropped'],
    ['SERVER_ERROR', 'Retry', 'Something went wrong on our side'],
    ['RATE_LIMITED', 'Retry', 'Too many messages at once'],
  ] as const)(
    '%s is recoverable: explains it and Retry sends the same message again',
    async (code, label, reason) => {
      const { onRetry } = await setup(code)

      await fireEvent.press(screen.getByRole('button', { name: label }))

      expect(screen.getByText(reason, { exact: false })).toBeVisible()
      expect(onRetry).toHaveBeenCalledWith('c-1')
    }
  )

  it('PAYMENT_REQUIRED: explains the used-up quota and Subscribe opens the paywall', async () => {
    const { onSubscribe, onRetry } = await setup('PAYMENT_REQUIRED')

    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }))

    expect(screen.getByText('You have used your free messages.')).toBeVisible()
    expect(onSubscribe).toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    expect(onRetry).not.toHaveBeenCalled()
  })

  it.each([
    ['MESSAGE_TOO_LONG', 'It is longer than 400 characters.'],
    ['CONTENT_REJECTED', 'This message was not accepted.'],
  ] as const)('%s: explains why and Edit gives the text back instead of a Retry', async (code, reason) => {
    const { onEdit } = await setup(code)

    await fireEvent.press(screen.getByRole('button', { name: 'Edit' }))

    expect(screen.getByText(reason)).toBeVisible()
    expect(onEdit).toHaveBeenCalledWith('c-1')
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  })

  it.each(['NETWORK', 'PAYMENT_REQUIRED', 'CONTENT_REJECTED'] as const)(
    '%s: Discard is always there',
    async (code) => {
      const { onDiscard } = await setup(code)

      await fireEvent.press(screen.getByRole('button', { name: 'Discard' }))

      expect(onDiscard).toHaveBeenCalledWith('c-1')
    }
  )

  it('keeps the error code out of the words and in the hint for QA', async () => {
    await setup('CONTENT_REJECTED')

    expect(screen.queryByText(/CONTENT_REJECTED/)).toBeNull()
    expect(screen.getByHintText('Error code CONTENT_REJECTED')).toBeVisible()
  })
})
