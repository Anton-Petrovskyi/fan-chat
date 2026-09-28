import { toDayKey } from './thread-items'

/** A bubble's time as the design writes it: "5:40 am", "12:05 pm". Local time. */
export function formatTimeLabel(timestamp: number): string {
  const date = new Date(timestamp)
  const hours = date.getHours()
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`
}

/** How a day row relates to today. The component turns it into words. */
export type DayRelation = 'today' | 'yesterday' | 'thisYear' | 'earlier'

/** `dayKey` and `todayKey` are local calendar days, `YYYY-MM-DD` (see `toDayKey`). */
export function getDayRelation(dayKey: string, todayKey: string): DayRelation {
  if (dayKey === todayKey) return 'today'
  const today = fromDayKey(todayKey)
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (dayKey === toDayKey(yesterday.getTime())) return 'yesterday'
  return dayKey.slice(0, 4) === todayKey.slice(0, 4) ? 'thisYear' : 'earlier'
}

/** A day row that is neither today nor yesterday: "Mon, Sep 28", with the year when it is not this one. */
export function formatDayDate(dayKey: string, withYear: boolean): string {
  return (withYear ? DATE_WITH_YEAR : DATE).format(fromDayKey(dayKey))
}

// English, like the rest of the copy. Built once: a formatter is expensive to create.
const DATE = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
const DATE_WITH_YEAR = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** Local midnight of a `YYYY-MM-DD` key. */
export function fromDayKey(dayKey: string): Date {
  const [year, month, day] = dayKey.split('-').map(Number)
  return new Date(year, month - 1, day)
}
