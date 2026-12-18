import { useState, useEffect } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Expand,
  MapPin,
  Plus,
  Users,
  RotateCw,
} from 'lucide-react'
import { type Booking, type Draft, newDraft, openings, MIN, CLOSE } from './bookings'
import { clock, time, dateKey, formatDay, shiftDay, durationText } from './dates'
import { useSchedule } from './useSchedule'
import { Calendar } from './components/Calendar'
import { Timeline } from './components/Timeline'
import { Dialog } from './components/Dialog'
import { BookingDialog } from './components/BookingDialog'

type View = 'help' | 'photo' | 'calendar' | { draft: Draft; booking?: Booking }

export default function App() {
  const [now, setNow] = useState(() => new Date())
  const today = dateKey(now)
  const [date, setDate] = useState(today)
  const [view, setView] = useState<View | null>(null)
  const [toast, setToast] = useState('')
  const { data, isError, isPending, refetch, isFetching } = useSchedule(date)
  const free = openings(data ?? [], date, now)
  const available = free.reduce((sum, gap) => sum + gap.end - gap.start, 0)
  const closed =
    date < today
      ? 'Прошедший день'
      : date === today && clock(now) > CLOSE - MIN
        ? 'Нет времени до 18:00'
        : 'Нет свободного времени'

  useEffect(() => {
    const update = () => setNow(new Date())
    const timer = setInterval(update, 10000)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', update)
    }
  }, [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3200)
    return () => clearTimeout(timer)
  }, [toast])
  function select(key: string) {
    setDate(key)
    setView(null)
  }
  function close() {
    setView(null)
  }
  const calendar = <Calendar key={date} date={date} today={today} onSelect={select} />
  const weekday = formatDay(date, { weekday: 'long' })
  return (
    <>
      <header className="top">
        <div className="wrap">
          <div className="brand">
            <img src="./mark.svg" alt="" width="34" height="34" />
            Roomly
          </div>
          <span className="top-title">Бронирование переговорной</span>
          <span className="clock" title="Местное время">
            <Clock3 size={17} />
            {time(clock(now))}
          </span>
          <button className="help" aria-label="Помощь" onClick={() => setView('help')}>
            <CircleHelp size={19} />
            <span>Помощь</span>
          </button>
        </div>
      </header>
      <main className="wrap layout">
        <aside>
          <section className="room card">
            <button
              className="photo"
              aria-label="Увеличить фото переговорной"
              onClick={() => setView('photo')}
            >
              <img src="./atlas.webp" alt="Светлая переговорная с большим столом и экраном" />
              <span>
                <Expand size={16} />
              </span>
            </button>
            <div className="room-info">
              <h1>Переговорная «Атлас»</h1>
              <div className="meta">
                <span>
                  <MapPin />3 этаж
                </span>
                <span>
                  <Users />8 мест
                </span>
                <span>
                  <Clock3 />
                  09:00 – 18:00
                </span>
              </div>
            </div>
          </section>
          {calendar}
        </aside>
        <section className="schedule card" aria-label="Расписание дня">
          <div className="toolbar">
            <div className="nav">
              <button
                className="icon"
                aria-label="Предыдущий день"
                onClick={() => select(shiftDay(date, -1))}
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                aria-label="Следующий день"
                onClick={() => select(shiftDay(date, 1))}
              >
                <ChevronRight />
              </button>
            </div>
            <button
              className="day"
              title="Открыть календарь"
              aria-haspopup="dialog"
              onClick={() => setView('calendar')}
            >
              <CalendarDays size={17} />
              <span aria-live="polite">
                {formatDay(date, { month: 'long', day: 'numeric' })}
                <span className="weekday">, {weekday}</span>
              </span>
            </button>
            <button className="today" onClick={() => select(today)}>
              Сегодня
            </button>
            <button
              className="primary create"
              disabled={!data || !free.length || isError}
              onClick={() => setView({ draft: newDraft(date, free[0]) })}
            >
              <Plus size={19} />
              Новая бронь
            </button>
          </div>
          {isPending ? (
            <div className="state" role="status">
              <RotateCw className="spin" />
              Загружаем расписание…
            </div>
          ) : isError ? (
            <div className="state" role="alert">
              Не удалось загрузить расписание
              <button className="secondary" disabled={isFetching} onClick={() => refetch()}>
                Попробовать снова
              </button>
            </div>
          ) : (
            <>
              <div className="timeline">
                <Timeline
                  key={date}
                  rows={data}
                  now={now}
                  date={date}
                  onCreate={(draft) => setView({ draft })}
                  onEdit={(booking) => setView({ booking, draft: booking })}
                />
              </div>
              <div className="summary">
                <span className={available ? 'available' : ''}>
                  {available ? 'Свободно ' + durationText(available) : closed}
                </span>
                {!available ? (
                  <button
                    className="link"
                    onClick={() => select(date < today ? today : shiftDay(date, 1))}
                  >
                    {date < today ? 'К сегодняшнему дню' : 'Следующий день'}
                    <ArrowRight size={15} />
                  </button>
                ) : (
                  <span className={data.length ? 'gesture' : 'empty'}>
                    {data.length
                      ? 'Зажмите и потяните, чтобы выбрать время'
                      : 'На этот день пока нет броней'}
                  </span>
                )}
              </div>
            </>
          )}
        </section>
      </main>
      {view === 'calendar' && (
        <Dialog title="Выберите дату" onClose={close}>
          {calendar}
        </Dialog>
      )}
      {view === 'help' && (
        <Dialog title="Как забронировать комнату" onClose={close}>
          <div className="tips">
            <p>
              Выберите день в календаре. Нажмите на свободное место в расписании или «Новая бронь».
            </p>
            <p>
              Чтобы выбрать интервал, зажмите кнопку мыши и потяните вверх или вниз. На телефоне
              сначала удерживайте палец на шкале. Отпустите, чтобы открыть форму. Клавиша Esc
              отменяет выделение.
            </p>
            <p>
              Укажите начало и окончание встречи. Можно выбрать от 30 минут до 2 часов в пределах
              09:00–18:00 по местному времени.
            </p>
            <p>
              Чтобы изменить или удалить бронь, нажмите на неё в расписании. Прошедшие встречи можно
              посмотреть и удалить.
            </p>
            <p>Это демо. Брони хранятся в вашем браузере и доступны в соседних вкладках.</p>
          </div>
        </Dialog>
      )}
      {view === 'photo' && (
        <Dialog title="Переговорная «Атлас»" onClose={close}>
          <img className="enlarged" alt="Переговорная «Атлас»" src="./atlas.webp" />
        </Dialog>
      )}
      {view && typeof view === 'object' && (
        <BookingDialog
          initial={view.draft}
          booking={view.booking}
          now={now}
          onClose={close}
          onDone={(key, message) => {
            select(key)
            setToast(message)
          }}
        />
      )}
      <div role="status">
        {toast && (
          <div className="toast">
            <Check size={18} />
            {toast}
          </div>
        )}
      </div>
    </>
  )
}
