import { sleep } from './sleep'

/** Time source. Everything that reads the time or waits goes through this port. */
export type Clock = {
  now(): number
  sleep(ms: number): Promise<void>
}

/**
 * Real clock. Jest modern fake timers replace both `Date.now` and `setTimeout`, so tests drive
 * this adapter with `jest.useFakeTimers()` and `jest.advanceTimersByTimeAsync()`.
 */
export const systemClock: Clock = {
  now: () => Date.now(),
  sleep,
}
