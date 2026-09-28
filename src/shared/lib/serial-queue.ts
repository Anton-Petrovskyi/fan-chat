export type SerialQueue = {
  /** Starts `task` after every task queued before it has settled. A failure does not block the next. */
  run<T>(task: () => Promise<T>): Promise<T>
}

/** Runs async tasks one at a time, in call order: a read-check-write can not interleave. */
export function createSerialQueue(): SerialQueue {
  let tail: Promise<unknown> = Promise.resolve()
  return {
    run(task) {
      const result = tail.then(task)
      tail = result.then(ignore, ignore)
      return result
    },
  }
}

function ignore() {}
