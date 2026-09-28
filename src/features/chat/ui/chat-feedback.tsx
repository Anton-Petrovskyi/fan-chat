import { AccessibilityInfo } from 'react-native'

import { useChatFeedback } from '@/features/chat/model/use-chat-feedback'
import type { ChatFeedbackEvent } from '@/features/chat/model/use-chat-feedback'
import { assertNever, haptics } from '@/shared/lib'

import { SEND_FAILURE_REASON } from './send-failure-copy'

/**
 * Speaks sends, failures and network changes to VoiceOver, and plays a haptic when a message
 * fails. Renders nothing; mounted once by the chat screen.
 */
export function ChatFeedback() {
  useChatFeedback((event) => {
    AccessibilityInfo.announceForAccessibility(describe(event))
    if (event.kind === 'failed') haptics.notify(event.haptic)
  })
  return null
}

function describe(event: ChatFeedbackEvent): string {
  switch (event.kind) {
    case 'failed':
      return event.recoverable ? copy.failedRetry : `${copy.notSent} ${SEND_FAILURE_REASON[event.code]}`
    case 'sent':
    case 'offline':
    case 'online':
      return copy[event.kind]
    default:
      return assertNever(event)
  }
}

const copy = {
  sent: 'Message sent',
  failedRetry: 'Message failed to send. Retry available',
  notSent: 'Message not sent:',
  offline: 'You are offline. Messages will send when you reconnect',
  online: 'Back online. Sending waiting messages',
} as const
