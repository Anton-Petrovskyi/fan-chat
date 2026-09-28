import { Profiler } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { act, fireEvent, render, screen } from '@testing-library/react-native'

import { stableClientIdPolicy } from '@/features/chat/lib/client-id-policy'
import { createChatRuntime } from '@/features/chat/model/chat-runtime'
import { ChatRuntimeContext } from '@/features/chat/model/chat-runtime-context'
import { createMockServices } from '@/mocks'
import { settle } from '@/mocks/test-utils'
import { PAGE_SIZE } from '@/shared/config'
import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { Composer } from './composer'
import { MessageList } from './message-list'

const METRICS = {
  frame: { x: 0, y: 0, width: 402, height: 874 },
  insets: { top: 62, left: 0, right: 0, bottom: 34 },
}

/** The list and the composer side by side, as on the screen, with the newest page loaded. */
async function setup() {
  const storage = new MemoryStorage()
  const ids = new CounterIdGenerator('msg')
  const services = createMockServices({ storage, clock: systemClock, ids })
  const chat = createChatRuntime({
    chatApi: services.chatApi,
    storage,
    clock: systemClock,
    ids,
    getIdPolicy: () => stableClientIdPolicy,
    online: true,
  })
  const [, page] = await settle(() => services.chatApi.fetchPage({ limit: PAGE_SIZE }))
  await chat.thread.getState().receiveNewestPage(page ?? [], PAGE_SIZE)
  const listRenders = jest.fn()
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <ChatRuntimeContext value={chat}>
        <Profiler id="message-list" onRender={listRenders}>
          <MessageList onSubscribe={jest.fn()} />
        </Profiler>
        <Composer hasAccess={false} onSubscribe={jest.fn()} />
      </ChatRuntimeContext>
    </SafeAreaProvider>
  )
  return { chat, services, listRenders }
}

beforeEach(() => {
  jest.useFakeTimers()
})

afterEach(() => {
  jest.useRealTimers()
})

describe('MessageList', () => {
  it('typing in the composer does not re-render the message list', async () => {
    const { listRenders } = await setup()
    await act(() => jest.runAllTimersAsync())
    const settled = listRenders.mock.calls.length

    for (const text of ['H', 'He', 'Hel', 'Hell', 'Hello']) {
      await fireEvent.changeText(screen.getByLabelText('Message'), text)
    }

    expect(settled).toBeGreaterThan(0)
    expect(listRenders).toHaveBeenCalledTimes(settled)
  })

  it('does re-render when a message arrives, so the check above can fail', async () => {
    const { chat, listRenders } = await setup()
    await act(() => jest.runAllTimersAsync())
    const settled = listRenders.mock.calls.length

    await act(() => chat.engine.send('Hello'))

    expect(listRenders.mock.calls.length).toBeGreaterThan(settled)
  })
})
