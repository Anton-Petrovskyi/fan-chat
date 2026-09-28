import { SafeAreaProvider } from 'react-native-safe-area-context'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import type { MessageQuota } from '@/entities/message'
import { stableClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import { createChatRuntime } from '@/features/chat/model/chat-runtime'
import { ChatRuntimeContext } from '@/features/chat/model/chat-runtime-context'
import { createMockServices } from '@/mocks'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage, STORAGE_KEYS } from '@/shared/storage'

import { Composer } from './composer'

const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
}

/** A disk that refuses to write the outbox: the message can not be persisted, so it is not queued. */
class OutboxWriteFails extends MemoryStorage {
  override async setItem(key: string, value: string): Promise<void> {
    if (key === STORAGE_KEYS.clientOutbox) throw new Error('Disk full')
    return super.setItem(key, value)
  }
}

/** The engine is not started, so a sent message stays queued where the test can see it. */
async function setup({ hasAccess = false, storage = new MemoryStorage() } = {}) {
  const ids = new CounterIdGenerator('msg')
  const { chatApi } = createMockServices({ storage, clock: systemClock, ids })
  const chat = createChatRuntime({
    chatApi,
    storage,
    clock: systemClock,
    ids,
    getIdPolicy: () => stableClientIdPolicy,
    online: true,
  })
  const onSubscribe = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ChatRuntimeContext value={chat}>
        <Composer hasAccess={hasAccess} onSubscribe={onSubscribe} />
      </ChatRuntimeContext>
    </SafeAreaProvider>
  )
  const setQuota = (quota: MessageQuota) => act(() => chat.thread.getState().setQuota(quota))
  const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Message'), text)
  return { chat, onSubscribe, setQuota, type }
}

const USED_UP: MessageQuota = { kind: 'limited', limit: 5, remaining: 0 }

describe('Composer', () => {
  it('keeps Send disabled while the field is empty or only spaces', async () => {
    const { type } = await setup()
    const send = () => screen.getByRole('button', { name: 'Send message' })
    expect(send()).toBeDisabled()

    await type('   ')
    expect(send()).toBeDisabled()

    await type('Hi')
    expect(send()).toBeEnabled()
  })

  it('counts the characters toward the 400 limit and stops the field there', async () => {
    const { type } = await setup()

    await type('Hello')

    expect(screen.getByText('5/400')).toBeVisible()
    expect(screen.getByLabelText('5 of 400 characters')).toBeVisible()
    expect(screen.getByLabelText('Message').props.maxLength).toBe(400)
  })

  it('shows the messages left, or Unlimited, and nothing before the server has said', async () => {
    const { setQuota } = await setup()
    const unknown = screen.queryByText(/Available messages/)

    await setQuota({ kind: 'limited', limit: 5, remaining: 3 })
    const limited = screen.getByText('Available messages: 3')
    await setQuota({ kind: 'unlimited' })

    expect(unknown).toBeNull()
    expect(limited).toBeTruthy()
    expect(screen.getByText('Available messages: Unlimited')).toBeVisible()
  })

  it('turns Send into Subscribe once the free messages are used up', async () => {
    const { setQuota, onSubscribe } = await setup()

    await setQuota(USED_UP)
    await fireEvent.press(screen.getByRole('button', { name: 'Subscribe' }))

    expect(screen.queryByRole('button', { name: 'Send message' })).toBeNull()
    expect(onSubscribe).toHaveBeenCalled()
  })

  it('keeps Send with paid access, even if the last count said none were left', async () => {
    const { setQuota } = await setup({ hasAccess: true })

    await setQuota(USED_UP)

    expect(screen.getByRole('button', { name: 'Send message' })).toBeTruthy()
  })

  it('shows the gift and attach buttons as not part of this demo, disabled', async () => {
    await setup()

    expect(screen.getByRole('button', { name: 'Send a gift. Not part of this demo' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Attach a file. Not part of this demo' })).toBeDisabled()
  })

  it('clears the field on send and the message waits in the outbox', async () => {
    const { chat, type } = await setup()
    await type('Hello')

    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }))

    expect(screen.getByLabelText('Message').props.value).toBe('')
    expect(chat.outbox.getState().items).toMatchObject([{ text: 'Hello', status: 'queued' }])
  })

  it('puts the text back and says so when the message could not be saved', async () => {
    const { chat, type } = await setup({ storage: new OutboxWriteFails() })
    await type('Hello')

    await fireEvent.press(screen.getByRole('button', { name: 'Send message' }))

    expect(screen.getByLabelText('Message').props.value).toBe('Hello')
    expect(screen.getByText(/could not be saved/)).toBeVisible()
    expect(chat.outbox.getState().items).toEqual([])
  })

  it('takes the text of a message refused for its content back for editing', async () => {
    const { chat } = await setup()

    await act(() => chat.edits.emit('Try this instead'))

    expect(screen.getByLabelText('Message').props.value).toBe('Try this instead')
  })
})
