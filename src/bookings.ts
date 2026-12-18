import { clock, dateKey, localDay, minutes, time } from './dates'

export type Draft = { date: string; start: string; end: string; title?: string }
export type Booking = Draft & { id: string }

export const OPEN = 9 * 60
export const CLOSE = 18 * 60
export const MIN = 30
export const MAX = 120
export const isDay = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dateKey(localDay(s)) === s
export const isTime = (s: unknown) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s)

export function validate(draft: Draft, now: Date): string | undefined {
  const { date, start, end, title } = draft
  if (!isDay(date)) return 'Укажите дату встречи.'
  if (!isTime(start) || !isTime(end)) return 'Укажите начало и окончание встречи.'
  if (start >= end) return 'Окончание должно быть позже начала.'
  if (minutes(start) < OPEN || minutes(end) > CLOSE) return 'Выберите время с 09:00 до 18:00.'
  const duration = minutes(end) - minutes(start)
  if (duration < MIN || duration > MAX) return 'Встреча должна длиться от 30 минут до 2 часов.'
  if (date < dateKey(now) || (date === dateKey(now) && minutes(start) < clock(now)))
    return 'Это время уже прошло. Выберите другое.'
  if (title !== undefined && (typeof title !== 'string' || title.length > 100))
    return 'Название может содержать до 100 символов.'
}

export function conflict(all: Booking[], draft: Draft, exceptId?: string) {
  return all.find(
    (b) => b.id !== exceptId && b.date === draft.date && b.start < draft.end && draft.start < b.end,
  )
}

// Keep minute precision for gaps next to a manually entered time.
export function openings(all: Booking[], date: string, now: Date) {
  if (date < dateKey(now)) return []
  let cursor = Math.max(OPEN, date === dateKey(now) ? clock(now) : OPEN)
  const intervals: { start: number; end: number }[] = []
  const busy = all.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start))
  for (const b of busy) {
    const start = minutes(b.start)
    if (start - cursor >= MIN) intervals.push({ start: cursor, end: start })
    cursor = Math.max(cursor, minutes(b.end))
  }
  if (CLOSE - cursor >= MIN) intervals.push({ start: cursor, end: CLOSE })
  return intervals
}

export function newDraft(date: string, gap: { start: number; end: number }): Draft {
  const round = Math.ceil(gap.start / MIN) * MIN
  const start = round + MIN <= gap.end ? round : gap.start
  return { date, title: '', start: time(start), end: time(Math.min(start + 60, gap.end)) }
}
