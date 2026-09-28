import { CounterIdGenerator, systemClock } from '@/shared/lib'
import { MemoryStorage } from '@/shared/storage'

import { createAppRuntime } from './create-app-runtime'

async function setup() {
  const runtime = createAppRuntime({
    storage: new MemoryStorage(),
    clock: systemClock,
    ids: new CounterIdGenerator('id'),
  })
  runtime.chat.engine.start()
  await idle()
  return runtime
}

const idle = () => jest.runAllTimersAsync()

beforeEach(() => {
  jest.useFakeTimers()
  jest.setSystemTime(new Date('2026-09-28T12:00:00Z'))
})

afterEach(() => {
  jest.useRealTimers()
})

describe('createAppRuntime', () => {
  it('tells the engine when the simulated network goes off and on: messages wait, then go out', async () => {
    const { services, chat } = await setup()

    await services.faults.set({ offline: true })
    await chat.engine.send('Hello')
    await idle()
    const whileOffline = chat.outbox.getState().items.map((item) => item.status)
    await services.faults.set({ offline: false })
    await idle()

    expect(whileOffline).toEqual(['queued'])
    expect(chat.connection.getState().online).toBe(true)
    expect(chat.outbox.getState().items).toEqual([])
  })

  it('reads the client id policy from the legacyIdPerRetry flag on every attempt', async () => {
    const { services, chat } = await setup()
    const send = jest.spyOn(services.chatApi, 'send')

    const [, stable] = await chat.engine.send('stable')
    await idle()
    await services.faults.set({ legacyIdPerRetry: true })
    const [, legacy] = await chat.engine.send('legacy')
    await idle()

    const sentIds = send.mock.calls.map(([request]) => request.clientId)
    expect(sentIds[0]).toBe(stable?.clientId)
    expect(sentIds[1]).not.toBe(legacy?.clientId)
  })
})
