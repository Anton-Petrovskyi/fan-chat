import { randomUUID } from 'expo-crypto'

/** Source of unique ids (client message ids, transaction ids in mocks). */
export type IdGenerator = {
  next(): string
}

/** UUID v4 from the platform's secure random source. */
export const systemIdGenerator: IdGenerator = {
  next: () => randomUUID(),
}

/** Deterministic ids for tests: `prefix-1`, `prefix-2`, … */
export class CounterIdGenerator implements IdGenerator {
  private count = 0

  constructor(private readonly prefix = 'id') {}

  next(): string {
    this.count += 1
    return `${this.prefix}-${this.count}`
  }
}
