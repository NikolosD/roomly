import { Calendar } from './Calendar'
import { TimeField } from './TimeField'
import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Trash2, Clock3, ChevronDown, CalendarDays } from 'lucide-react'
import { api, ApiError } from '../api/bookings'
import {
  conflict,
  openings,
  validate,
  isDay,
  isTime,
  CLOSE,
  MIN,
  MAX,
  type Draft,
  type Booking,
} from '../bookings'
import { dateKey, durationText, minutes, time, formatDay } from '../dates'
import { scheduleKey, useSchedule } from '../useSchedule'
import { Dialog } from './Dialog'

type Props = {
  initial: Draft
  booking?: Booking
  now: Date
  onClose: () => void
  onDone: (date: string, message: string) => void
}

export function BookingDialog({ initial, booking, now, onClose, onDone }: Props) {
  const [draft, setDraft] = useState(initial)
  const [deleting, setDeleting] = useState(false)
  const [serverError, setServerError] = useState('')
  const client = useQueryClient()
  const schedule = useSchedule(draft.date, isDay(draft.date))
  const id = booking?.id
  const { start, end, date, title } = draft
  const length = minutes(end) - minutes(start)
  const issue = validate(draft, now)
  const overlap = !issue && conflict(schedule.data ?? [], draft, id)
  const gaps = openings(
    (schedule.data ?? []).filter((b) => b.id !== id),
    date,
    now,
  )
  const [calendarOpen, setCalendarOpen] = useState(false)
  const lastLength = useRef(60)
  const startOptions = gaps.flatMap((gap) => {
    const times = [gap.start]
    for (let n = (Math.floor(gap.start / 15) + 1) * 15; n <= gap.end - MIN; n += 15) times.push(n)
    return times
  })
  const freeUntil = gaps.find(
    (gap) => gap.start <= minutes(start) && gap.end >= minutes(start) + MIN,
  )?.end
  const endOptions: number[] = []
  if (isTime(start) && freeUntil) {
    const latest = Math.min(freeUntil, minutes(start) + MAX)
    for (let n = minutes(start) + MIN; n < latest; n += 15) endOptions.push(n)
    endOptions.push(latest)
  }
  const alternatives = overlap
    ? gaps
        .filter((gap) => gap.end - gap.start >= length)
        .map((gap) => Math.max(gap.start, Math.min(minutes(start), gap.end - length)))
        .sort((a, b) => Math.abs(a - minutes(start)) - Math.abs(b - minutes(start)))
    : []
  const suggested = alternatives[0]
  const message =
    serverError ||
    (!deleting &&
      (issue ||
        (overlap &&
          'В это время уже есть встреча с ' + overlap.start + ' до ' + overlap.end + '.')))

  async function refresh() {
    const dates = new Set([date, initial.date])
    await Promise.all(
      [...dates].map((day) => client.invalidateQueries({ queryKey: scheduleKey(day) })),
    )
  }
  const mutation = useMutation({
    mutationFn: async () => {
      if (deleting && id) await api.remove(id)
      else await api.save(draft, id)
    },
    onSuccess: async () => {
      await refresh()
      onDone(
        deleting ? initial.date : date,
        deleting ? 'Бронь удалена' : id ? 'Изменения сохранены' : 'Переговорная забронирована',
      )
    },
    onError: async (error) => {
      if (error instanceof ApiError && [409, 404].includes(error.status)) await refresh()
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Не удалось связаться с сервером. Попробуйте ещё раз.',
      )
    },
  })
  const busy = mutation.isPending
  const blocked =
    busy || (!deleting && Boolean(issue || overlap || !schedule.data || schedule.isError))
  function change(fields: Partial<Draft>) {
    setServerError('')
    setDraft((prev) => ({ ...prev, ...fields }))
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (blocked) return
    setServerError('')
    mutation.mutate()
  }
  function changeStart(value: string) {
    if (isTime(start) && isTime(end) && length >= MIN && length <= MAX) lastLength.current = length
    const next = minutes(value) + lastLength.current
    change({
      start: value,
      ...(isTime(value)
        ? {
            end: time(
              Math.min(
                next,
                gaps.find((gap) => gap.start <= minutes(value) && gap.end >= minutes(value) + MIN)
                  ?.end ?? CLOSE,
              ),
            ),
          }
        : {}),
    })
  }

  return (
    <Dialog
      title={deleting ? 'Удалить бронь?' : id ? 'Изменить бронь' : 'Новая бронь'}
      onClose={onClose}
      busy={busy}
    >
      <form onSubmit={submit} noValidate>
        <fieldset disabled={busy}>
          {deleting ? (
            <p>
              Встреча «{initial.title || 'Без названия'}»{' '}
              {formatDay(initial.date, { day: 'numeric', month: 'long' })} с {initial.start} до{' '}
              {initial.end} будет удалена.
            </p>
          ) : (
            <>
              <input
                className="meeting-name"
                type="text"
                aria-label="Название встречи"
                maxLength={100}
                placeholder="Название встречи"
                value={title ?? ''}
                onChange={(e) => change({ title: e.target.value })}
              />
              <div className="when">
                <button
                  type="button"
                  className="date-field"
                  aria-expanded={calendarOpen}
                  onClick={() => setCalendarOpen(!calendarOpen)}
                >
                  <CalendarDays size={18} />
                  {formatDay(date, {
                    day: 'numeric',
                    month: 'long',
                    ...(date.slice(0, 4) !== dateKey(now).slice(0, 4) ? { year: 'numeric' } : {}),
                  })}
                  , {formatDay(date, { weekday: 'long' })}
                  <ChevronDown size={16} />
                </button>
                {calendarOpen && (
                  <Calendar
                    date={date}
                    today={dateKey(now)}
                    onSelect={(key) => {
                      change({ date: key })
                      setCalendarOpen(false)
                    }}
                  />
                )}
                <div className="times">
                  <Clock3 size={18} />
                  <TimeField
                    label="Начало"
                    value={start}
                    options={startOptions}
                    onChange={changeStart}
                  />
                  <ArrowRight size={16} />
                  <TimeField
                    label="Окончание"
                    value={end}
                    options={endOptions}
                    onChange={(value) => change({ end: value })}
                  />
                </div>
              </div>
              <div className="durations" role="group" aria-label="Длительность">
                {[30, 60, 90, 120].map((n) => (
                  <button
                    type="button"
                    key={n}
                    disabled={!isTime(start) || minutes(start) + n > (freeUntil ?? CLOSE)}
                    aria-pressed={isTime(start) && isTime(end) && length === n}
                    onClick={() => change({ end: time(minutes(start) + n) })}
                  >
                    {durationText(n)}
                  </button>
                ))}
              </div>

              {schedule.isError && (
                <div role="alert">
                  Не удалось проверить время.{' '}
                  <button type="button" className="link" onClick={() => schedule.refetch()}>
                    Повторить
                  </button>
                </div>
              )}
            </>
          )}
          {message && (
            <div className="warning" role="alert">
              {message}
              {!deleting &&
                overlap &&
                (suggested !== undefined ? (
                  <button
                    className="link"
                    type="button"
                    onClick={() =>
                      change({ start: time(suggested), end: time(suggested + length) })
                    }
                  >
                    Выбрать {time(suggested)} – {time(suggested + length)}
                  </button>
                ) : (
                  <div>На этот день нет свободного времени такой длительности.</div>
                ))}
            </div>
          )}
          <div className="actions">
            {id && !deleting && (
              <button
                type="button"
                className="remove"
                aria-label="Удалить бронь"
                title="Удалить бронь"
                onClick={() => {
                  setServerError('')
                  setDeleting(true)
                }}
              >
                <Trash2 size={18} />
              </button>
            )}
            <button
              type="button"
              className="secondary"
              onClick={() => {
                if (deleting) {
                  setDeleting(false)
                  setServerError('')
                } else onClose()
              }}
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={blocked}
              className={deleting ? 'primary danger' : 'primary'}
            >
              {busy
                ? deleting
                  ? 'Удаляем…'
                  : 'Сохраняем…'
                : deleting
                  ? 'Удалить'
                  : id
                    ? 'Сохранить'
                    : 'Забронировать'}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  )
}
