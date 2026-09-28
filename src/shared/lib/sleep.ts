/** Resolves after `ms` milliseconds. Uses `setTimeout`, so Jest fake timers control it. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
