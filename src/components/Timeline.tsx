import { Clock3, Ellipsis, Plus } from 'lucide-react'
import { CLOSE, OPEN, MIN, type Booking, type Draft, openings } from '../bookings'
import { clock, dateKey, durationText, minutes, time } from '../dates'
import { useRangeSelection } from '../useRangeSelection'

type Props = {
  date: string
  now: Date
  rows: Booking[]
  onEdit: (row: Booking) => void
  onCreate: (draft: Draft) => void
}
const position = (n: number) => ((n - OPEN) / (CLOSE - OPEN)) * 100 + '%'
const colors = ['blue', 'violet', 'mint', 'peach']
const seedColors: Record<string, string> = {
  team: 'blue',
  sprint: 'violet',
  client: 'mint',
  design: 'peach',
  demo: 'blue',
  interview: 'mint',
}

export function Timeline({ date, now, rows, onEdit, onCreate }: Props) {
  const current = date === dateKey(now) ? clock(now) : date < dateKey(now) ? CLOSE : OPEN
  const free = openings(rows, date, now)
  const { track, selection, slotProps } = useRangeSelection(date, onCreate)
  return (
    <div ref={track} className={selection ? 'track selecting' : 'track'}>
      {Array.from({ length: 19 }, (_, i) => (
        <div
          key={i}
          className={i % 2 ? 'line half' : 'line'}
          style={{ top: position(OPEN + i * MIN) }}
        >
          {!(i % 2) &&
            !(current > OPEN && current < CLOSE && Math.abs(OPEN + i * MIN - current) < 23) && (
              <span>{time(OPEN + i * MIN)}</span>
            )}
        </div>
      ))}
      {current > OPEN && (
        <div className="past" style={{ height: position(Math.min(current, CLOSE)) }} />
      )}
      {free.flatMap((gap) => {
        const slots = []
        let cursor = gap.start
        while (cursor + MIN <= gap.end) {
          const next = cursor + MIN
          const end = next + MIN > gap.end ? gap.end : next
          const draft = { date, start: time(cursor), end: time(Math.min(cursor + 60, gap.end)) }
          slots.push(
            <button
              key={cursor}
              className="slot"
              style={{ top: position(cursor), bottom: 'calc(100% - ' + position(end) + ')' }}
              aria-label={'Забронировать с ' + draft.start}
              {...slotProps(gap, draft)}
            >
              <span>
                <Plus size={16} /> {draft.start} – {draft.end}
              </span>
            </button>,
          )
          cursor = end
        }
        return slots
      })}
      {rows.map((row, index) => {
        const length = minutes(row.end) - minutes(row.start)
        const title = row.title || 'Без названия'
        const color = seedColors[row.id] ?? colors[index % colors.length]
        return (
          <button
            key={row.id}
            className={[
              'event',
              color,
              length < 60 ? 'short' : '',
              minutes(row.end) <= current ? 'finished' : '',
            ].join(' ')}
            title={title + ' · ' + row.start + ' – ' + row.end}
            onClick={() => onEdit(row)}
            style={{
              top: position(minutes(row.start)),
              height: (length / (CLOSE - OPEN)) * 100 + '%',
            }}
          >
            <span className="event-content">
              <strong>{title}</strong>
              <span className="event-time">
                <Clock3 size={14} />
                {row.start} – {row.end}
              </span>
            </span>
            <Ellipsis className="more" size={20} />
          </button>
        )
      })}
      {selection && (
        <div
          className="selection"
          role="status"
          style={{
            top: position(selection.start),
            bottom: 'calc(100% - ' + position(selection.end) + ')',
          }}
        >
          <Clock3 size={16} />
          {time(selection.start)} – {time(selection.end)}
          <span>{durationText(selection.end - selection.start)}</span>
          {selection.limit && <small>{selection.limit}</small>}
        </div>
      )}
      {current > OPEN && current < CLOSE && (
        <div className="now" style={{ top: position(current) }}>
          <span>{time(current)}</span>
        </div>
      )}
    </div>
  )
}
