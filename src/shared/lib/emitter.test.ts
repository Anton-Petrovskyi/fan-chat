import { createEmitter } from './emitter'

describe('createEmitter', () => {
  it('delivers values to subscribers until they unsubscribe', () => {
    const emitter = createEmitter<number>()
    const listener = jest.fn()

    const unsubscribe = emitter.subscribe(listener)
    emitter.emit(1)
    unsubscribe()
    emitter.emit(2)

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith(1)
  })

  it('still reaches the other listeners when one throws', () => {
    const emitter = createEmitter<string>()
    const second = jest.fn()
    emitter.subscribe(() => {
      throw new Error('broken listener')
    })
    emitter.subscribe(second)

    emitter.emit('hello')

    expect(second).toHaveBeenCalledWith('hello')
  })
})
