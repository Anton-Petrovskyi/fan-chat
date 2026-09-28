/** Returns a float in [0, 1). */
export type RandomSource = () => number

// Module-level aliases: Jest runs modules in a vm context where every global lookup (`Math`) is
// ~15x slower, and the history generator calls these hundreds of thousands of times.
const { floor, imul } = Math

/** mulberry32: small, fast, good enough for fake data. Same seed, same sequence. */
export function createSeededRandom(seed: number): RandomSource {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = imul(t ^ (t >>> 15), t | 1)
    t ^= t + imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Mixes a base seed with an index into a new seed (murmur3 finalizer), so item N can get its own
 * random stream without generating items 0..N-1 first.
 */
export function deriveSeed(seed: number, index: number): number {
  let hash = (seed ^ imul(index, 0x9e3779b1)) >>> 0
  hash = imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  return (hash ^ (hash >>> 16)) >>> 0
}

/** Integer in [min, max], both inclusive. */
export function randomInt(random: RandomSource, min: number, max: number): number {
  return min + floor(random() * (max - min + 1))
}

export function pickOne<T>(random: RandomSource, items: readonly [T, ...T[]]): T {
  return items[randomInt(random, 0, items.length - 1)]
}
