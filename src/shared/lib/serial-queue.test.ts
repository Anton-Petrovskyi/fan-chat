import { createSerialQueue } from './serial-queue'

describe('createSerialQueue', () => {
  it('runs tasks one at a time in call order', async () => {
    const queue = createSerialQueue()
    const events: string[] = []
    const task = (name: string) => async () => {
      events.push(`${name} start`)
      await Promise.resolve()
      events.push(`${name} end`)
      return name
    }

    const results = await Promise.all([queue.run(task('a')), queue.run(task('b'))])

    expect(results).toEqual(['a', 'b'])
    expect(events).toEqual(['a start', 'a end', 'b start', 'b end'])
  })

  it('keeps going after a task fails and hands the failure to its caller', async () => {
    const queue = createSerialQueue()

    const failing = queue.run(async () => {
      throw new Error('boom')
    })
    const next = queue.run(async () => 'next')

    await expect(failing).rejects.toThrow('boom')
    await expect(next).resolves.toBe('next')
  })
})
