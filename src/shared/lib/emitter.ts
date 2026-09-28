import { logger } from './logger'
import { tryCatchSync } from './result'

export type Listener<T> = (value: T) => void

export type Emitter<T> = {
  emit(value: T): void
  /** Returns the unsubscribe function. */
  subscribe(listener: Listener<T>): () => void
}

/** A set of listeners. One listener throwing does not stop the others. */
export function createEmitter<T>(): Emitter<T> {
  const listeners = new Set<Listener<T>>()
  return {
    emit(value) {
      for (const listener of [...listeners]) {
        const [error] = tryCatchSync(() => listener(value))
        if (error) logger.warn('A listener threw', error)
      }
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}
