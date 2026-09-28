import { render, screen } from '@testing-library/react-native'

import type { DeliveryStatus, SendError } from '@/entities/message'

import { MessageBubble } from './message-bubble'

type Case = {
  status: DeliveryStatus
  error?: Pick<SendError, 'code' | 'recoverable'>
  shown: string | null
  spoken: string
}

function renderOwn({ status, error }: Case) {
  return render(
    <MessageBubble
      text="Hello"
      isOwn
      status={status}
      timeLabel="5:40 am"
      errorCode={error?.code ?? null}
      recoverable={error?.recoverable ?? false}
    />
  )
}

describe('MessageBubble', () => {
  it.each<Case>([
    { status: 'queued', shown: 'Waiting to send', spoken: 'Waiting to send.' },
    { status: 'sending', shown: 'Sending…', spoken: 'Sending.' },
    { status: 'sent', shown: null, spoken: 'Sent.' },
    {
      status: 'failed',
      error: { code: 'NETWORK', recoverable: true },
      shown: 'Not sent',
      spoken: 'Failed to send. Retry available.',
    },
    {
      status: 'failed',
      error: { code: 'CONTENT_REJECTED', recoverable: false },
      shown: 'Not sent',
      spoken: 'Not sent: This message was not accepted.',
    },
  ])('$status $error.code: says "$shown" and VoiceOver hears "$spoken"', async (row) => {
    await renderOwn(row)

    expect(screen.getByLabelText(`You: Hello. 5:40 am. ${row.spoken}`)).toBeVisible()
    if (row.shown) expect(screen.getByText(row.shown)).toBeVisible()
    else expect(screen.queryByText(/Waiting|Sending|Not sent/)).toBeNull()
  })

  it('reads a creator message with the creator’s name and no delivery status', async () => {
    await render(
      <MessageBubble
        text="Hi!"
        isOwn={false}
        status="sent"
        timeLabel="5:40 am"
        errorCode={null}
        recoverable={false}
      />
    )

    expect(screen.getByLabelText('Ethan Shoots: Hi! 5:40 am.')).toBeVisible()
  })
})
