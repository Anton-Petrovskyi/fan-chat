import { toDayKey } from './thread-items'
import { formatDayDate, formatTimeLabel, fromDayKey, getDayRelation } from './time-labels'

const at = (year: number, month: number, day: number, hours = 0, minutes = 0) =>
  new Date(year, month - 1, day, hours, minutes).getTime()

describe('formatTimeLabel', () => {
  it.each([
    [at(2026, 9, 28, 5, 40), '5:40 am'],
    [at(2026, 9, 28, 0, 5), '12:05 am'],
    [at(2026, 9, 28, 12, 0), '12:00 pm'],
    [at(2026, 9, 28, 23, 59), '11:59 pm'],
  ])('writes %s as "%s", as the design does', (timestamp, label) => {
    expect(formatTimeLabel(timestamp)).toBe(label)
  })
})

describe('getDayRelation', () => {
  const today = toDayKey(at(2026, 3, 1, 9))

  it.each([
    ['2026-03-01', 'today'],
    ['2026-02-28', 'yesterday'],
    ['2026-02-27', 'thisYear'],
    ['2025-12-31', 'earlier'],
  ] as const)('%s is %s when today is 2026-03-01 (yesterday across a month end)', (dayKey, relation) => {
    expect(getDayRelation(dayKey, today)).toBe(relation)
  })

  it('finds yesterday across a year end', () => {
    expect(getDayRelation('2025-12-31', '2026-01-01')).toBe('yesterday')
  })

  it('reads a day key back as local midnight of that day', () => {
    expect(fromDayKey('2026-09-28').getTime()).toBe(at(2026, 9, 28))
  })
})

describe('formatDayDate', () => {
  it('names the weekday and date, and adds the year for an earlier year', () => {
    expect(formatDayDate('2026-09-28', false)).toBe('Mon, Sep 28')
    expect(formatDayDate('2025-12-31', true)).toBe('Dec 31, 2025')
  })
})
