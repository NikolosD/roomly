import { http, HttpResponse, delay } from 'msw'
import { conflict, isDay, validate, type Booking, type Draft } from '../bookings'
import { dateKey, shiftDay } from '../dates'

const KEY = 'roomly.bookings.v1'
const url = '*/api/bookings'
const error = (status: number, message: string) => HttpResponse.json({ message }, { status })
const missing = () => error(404, 'Бронь уже удалена. Расписание обновлено.')

function seed(today: string): Booking[] {
  const tomorrow = shiftDay(today, 1)
  return [
    { id: 'team', date: today, start: '09:30', end: '10:30', title: 'Синхронизация команды' },
    { id: 'sprint', date: today, start: '11:00', end: '12:00', title: 'Планирование спринта' },
    { id: 'client', date: today, start: '13:00', end: '14:30', title: 'Встреча с клиентом' },
    { id: 'design', date: today, start: '16:00', end: '17:00', title: 'Дизайн-ревью' },
    { id: 'demo', date: tomorrow, start: '10:00', end: '11:00', title: 'Демо продукта' },
    { id: 'interview', date: tomorrow, start: '14:00', end: '15:00', title: 'Собеседование' },
  ]
}

function store(rows: Booking[]) {
  localStorage.setItem(KEY, JSON.stringify(rows))
}

// Serialize the entire read/check/write operation, including across tabs.
async function transaction(run: (all: Booking[]) => Response) {
  await delay(240)
  function execute() {
    const raw = localStorage.getItem(KEY)
    const rows: Booking[] = raw ? JSON.parse(raw) : seed(dateKey(new Date()))
    if (!raw) store(rows)
    return run(rows)
  }
  try {
    return navigator.locks ? await navigator.locks.request(KEY, execute) : execute()
  } catch {
    return error(500, 'Не удалось прочитать или сохранить бронирования.')
  }
}

async function save(request: Request, id?: string) {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body))
    return error(400, 'Некорректные данные.')
  return transaction((all) => {
    const current = all.find((row) => row.id === id)
    if (id && !current) return missing()
    const { date, start, end, title } = { ...current, ...body } as Draft
    const draft = { date, start, end, title }
    const issue = validate(draft, new Date())
    if (issue) return error(422, issue)
    if (conflict(all, draft, id))
      return error(409, 'Это время только что заняли. Выберите другой интервал.')
    const saved = { ...draft, title: title?.trim(), id: id ?? crypto.randomUUID() }
    store([...all.filter((row) => row.id !== id), saved])
    return HttpResponse.json(saved, { status: id ? 200 : 201 })
  })
}

export const handlers = [
  http.get(url, ({ request }) => {
    const date = new URL(request.url).searchParams.get('date')
    if (!isDay(date)) return error(400, 'Неверная дата.')
    return transaction((all) =>
      HttpResponse.json(
        all.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start)),
      ),
    )
  }),
  http.post(url, ({ request }) => save(request)),
  http.patch(url + '/:id', ({ request, params }) => save(request, String(params.id))),
  http.delete(url + '/:id', ({ params }) =>
    transaction((all) => {
      const next = all.filter((b) => b.id !== params.id)
      if (next.length === all.length) return missing()
      store(next)
      return new HttpResponse(null, { status: 204 })
    }),
  ),
]
