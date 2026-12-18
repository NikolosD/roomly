import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupServer } from 'msw/node'
import { handlers } from '../src/mocks/handlers'

const server = setupServer(...handlers)
const url = 'https://roomly.test/api/bookings'
const draft = { date: '2099-01-02', start: '10:00', end: '11:00', title: 'Демо' }
const storage = new Map<string, string>()
function send(method: string, body: Partial<typeof draft>, id = '') {
  return fetch(url + (id ? '/' + id : ''), { method, body: JSON.stringify(body) })
}

beforeAll(() => {
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, v: string) => storage.set(key, v),
  })
  server.listen({ onUnhandledRequest: 'error' })
})
beforeEach(() => storage.clear())
afterAll(() => {
  server.close()
  vi.unstubAllGlobals()
})

describe('mock REST API', () => {
  it('checks requests independently of the UI', async () => {
    expect((await fetch(url + '?date=2023-02-29')).status).toBe(400)
    expect((await send('POST', { ...draft, end: '10:05' })).status).toBe(422)
    expect((await send('POST', { ...draft, date: '2001-10-01' })).status).toBe(422)
    expect((await send('PATCH', draft, 'missing')).status).toBe(404)
  })
  it('returns 409 for a stale write, preserves the winning record and allows adjacency', async () => {
    const result = await send('POST', draft)
    expect(result.status).toBe(201)
    const { id } = await result.json()
    expect((await send('POST', draft)).status).toBe(409)
    expect((await send('PATCH', { title: 'Новое имя' }, id)).status).toBe(200)
    expect((await send('POST', { ...draft, start: '11:00', end: '12:00' })).status).toBe(201)
    expect((await send('PATCH', { end: '11:30' }, id)).status).toBe(409)
    const list = await (await fetch(url + '?date=' + draft.date)).json()
    expect(list).toHaveLength(2)
    expect(list[0]).toMatchObject({ id, title: 'Новое имя', end: '11:00' })
    expect((await fetch(url + '/' + id, { method: 'DELETE' })).status).toBe(204)
    expect((await fetch(url + '/' + id, { method: 'DELETE' })).status).toBe(404)
  })
})
