import { createSeededRandom, deriveSeed, pickOne, randomInt } from './seeded-random'

function take(seed: number, count: number): number[] {
  const random = createSeededRandom(seed)
  return Array.from({ length: count }, () => random())
}

describe('createSeededRandom', () => {
  it('produces the same sequence for the same seed', () => {
    expect(take(2026, 5)).toEqual(take(2026, 5))
  })

  it('produces different sequences for different seeds', () => {
    expect(take(1, 5)).not.toEqual(take(2, 5))
  })

  it('returns floats in [0, 1)', () => {
    const values = take(7, 10_000)

    expect(values.every((value) => value >= 0 && value < 1)).toBe(true)
  })

  it('spreads values roughly evenly', () => {
    const values = take(99, 10_000)
    const lowerHalf = values.filter((value) => value < 0.5).length

    expect(lowerHalf).toBeGreaterThan(4_800)
    expect(lowerHalf).toBeLessThan(5_200)
  })
})

describe('deriveSeed', () => {
  it('is a pure function of (seed, index)', () => {
    expect(deriveSeed(2026, 49_999)).toBe(deriveSeed(2026, 49_999))
  })

  it('gives neighbouring indexes unrelated streams', () => {
    const firstValues = new Set(
      Array.from({ length: 1_000 }, (_, index) => createSeededRandom(deriveSeed(2026, index))())
    )

    expect(firstValues.size).toBe(1_000)
  })

  it('returns an unsigned 32-bit integer', () => {
    const seed = deriveSeed(-1, 123)

    expect(Number.isInteger(seed)).toBe(true)
    expect(seed).toBeGreaterThanOrEqual(0)
    expect(seed).toBeLessThanOrEqual(0xffffffff)
  })
})

describe('randomInt and pickOne', () => {
  it('stays within inclusive bounds and hits both ends', () => {
    const random = createSeededRandom(5)
    const values = new Set(Array.from({ length: 1_000 }, () => randomInt(random, 3, 6)))

    expect([...values].sort()).toEqual([3, 4, 5, 6])
  })

  it('picks every item of a list over enough draws', () => {
    const random = createSeededRandom(11)
    const items = ['a', 'b', 'c'] as const
    const picked = new Set(Array.from({ length: 100 }, () => pickOne(random, items)))

    expect(picked).toEqual(new Set(items))
  })
})
