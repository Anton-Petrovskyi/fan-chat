import { useEffect, useEffectEvent, useState } from 'react'

import type { MessageQuota } from '@/entities/message'
import { canSendText, getComposerAction } from '@/features/chat/lib/composer'
import type { ComposerAction } from '@/features/chat/lib/composer'
import { haptics } from '@/shared/lib'

import { useChatRuntime } from './chat-runtime-context'
import { useSendMessage } from './use-send-message'

export type Composer = {
  /** The draft. It lives here, in the composer, so typing never re-renders the conversation. */
  text: string
  setText(text: string): void
  /** Clears the input and sends. When the message could not be saved, the text comes back. */
  submit(): void
  canSend: boolean
  action: ComposerAction
  quota: MessageQuota | null
  /** The last message could not be saved on the device, so it was not queued. */
  saveFailed: boolean
}

/** `onEdit` runs after "Edit" on a failed message put its text in the draft (to focus the input). */
export function useComposer(hasAccess: boolean, onEdit: () => void): Composer {
  const { edits } = useChatRuntime()
  const { send, quota } = useSendMessage()
  const [text, setDraft] = useState('')
  const [saveFailed, setSaveFailed] = useState(false)
  const handleEdit = useEffectEvent((edited: string) => {
    setDraft(edited)
    onEdit()
  })

  useEffect(() => edits.subscribe((edited) => handleEdit(edited)), [edits])

  const setText = (next: string) => {
    setDraft(next)
    setSaveFailed(false)
  }

  const submit = async () => {
    const draft = text
    setDraft('')
    haptics.impact()
    const [error] = await send(draft)
    setSaveFailed(error !== null)
    // Nothing was queued: the words go back, unless the user already started a new message.
    if (error) setDraft((current) => (current === '' ? draft : current))
  }

  return {
    text,
    setText,
    submit: () => void submit(),
    canSend: canSendText(text),
    action: getComposerAction(quota, hasAccess),
    quota,
    saveFailed,
  }
}
