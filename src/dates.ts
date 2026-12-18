const pad = (n: number) => String(n).padStart(2, '0')

export const dateKey = (d: Date) =>
  [String(d.getFullYear()).padStart(4, '0'), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
// Noon avoids crossing a local date boundary when the UTC offset changes.
export const localDay = (key: string) => new Date(key + 'T12:00:00')
export function shiftDay(key: string, delta: number) {
  const day = localDay(key)
  day.setDate(day.getDate() + delta)
  return dateKey(day)
}
export function formatDay(key: string, options: Intl.DateTimeFormatOptions) {
  return localDay(key).toLocaleDateString('ru-RU', options)
}
export const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3))
export const time = (n: number) => pad(Math.floor(n / 60)) + ':' + pad(n % 60)
export const clock = (now: Date) => now.getHours() * 60 + now.getMinutes()
export const durationText = (n: number) =>
  [n >= 60 && Math.floor(n / 60) + ' ч', n % 60 && (n % 60) + ' мин'].filter(Boolean).join(' ')
