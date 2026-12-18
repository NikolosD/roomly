import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatDay, localDay, shiftDay } from '../dates'

type Props = { date: string; today: string; onSelect: (date: string) => void }

export function Calendar({ date, today, onSelect }: Props) {
  const [month, setMonth] = useState(date.slice(0, 7) + '-01')
  const first = localDay(month)
  const offset = (first.getDay() + 6) % 7
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const count = Math.ceil((days + offset) / 7) * 7

  return (
    <section className="calendar card" aria-label="Выбор даты">
      <div className="month">
        <h2 aria-live="polite">
          {formatDay(month, { month: 'long' })} {first.getFullYear()}
        </h2>
        <button
          type="button"
          className="icon"
          aria-label="Предыдущий месяц"
          onClick={() => setMonth(shiftDay(month, -1).slice(0, 7) + '-01')}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          className="icon"
          aria-label="Следующий месяц"
          onClick={() => setMonth(shiftDay(month, days))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="month-grid">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((w) => (
          <span key={w}>{w}</span>
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = shiftDay(month, i - offset)
          return (
            <button
              type="button"
              key={key}
              onClick={() => {
                setMonth(key.slice(0, 7) + '-01')
                onSelect(key)
              }}
              className={key.slice(0, 7) !== month.slice(0, 7) ? 'outside' : ''}
              aria-label={formatDay(key, { dateStyle: 'full' })}
              aria-current={key === today ? 'date' : undefined}
              aria-pressed={date === key}
            >
              {Number(key.slice(-2))}
            </button>
          )
        })}
      </div>
    </section>
  )
}
