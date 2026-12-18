import { CLOSE, MAX, MIN, OPEN } from './bookings'

export type Interval = { start: number; end: number }
export type Selection = Interval & { limit?: string }

// A pointer near a grid line refers to the boundary, not the next slot.
const tolerance = 4
export function selectRange(gap: Interval, origin: number, pointer: number): Selection {
  const floor = (n: number) => gap.start + Math.floor((n - gap.start + tolerance) / MIN) * MIN
  const ceil = (n: number) => gap.start + Math.ceil((n - gap.start - tolerance) / MIN) * MIN

  if (pointer < origin) {
    const end = Math.min(gap.end, Math.max(gap.start + MIN, ceil(origin)))
    const start = Math.max(gap.start, end - MAX, Math.min(end - MIN, floor(pointer)))
    const limit =
      pointer < start - tolerance
        ? end - start === MAX
          ? 'Максимум 2 часа'
          : gap.start === OPEN
            ? 'Начало дня'
            : 'Раньше недоступно'
        : undefined
    return { start, end, limit }
  }

  const start = Math.max(gap.start, Math.min(gap.end - MIN, floor(origin)))
  const end = Math.min(gap.end, start + MAX, Math.max(start + MIN, ceil(pointer)))
  const limit =
    pointer > end + tolerance
      ? end - start === MAX
        ? 'Максимум 2 часа'
        : gap.end === CLOSE
          ? 'Конец дня'
          : 'Дальше занято'
      : undefined
  return { start, end, limit }
}
