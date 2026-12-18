import type { Booking, Draft } from '../bookings'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const endpoint = import.meta.env.VITE_BOOKINGS_API || './api/bookings'

async function request<T>(url: string, method: string, data?: Draft): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!response.ok) {
    const error = await response.json().catch(() => null)
    throw new ApiError(response.status, error?.message || 'Ошибка сервера. Попробуйте ещё раз.')
  }
  if (response.status === 204) return undefined as T
  return response.json()
}

export const api = {
  list: (date: string) => request<Booking[]>(endpoint + '?date=' + encodeURIComponent(date), 'GET'),
  save: (draft: Draft, id?: string) =>
    id
      ? request<Booking>(endpoint + '/' + encodeURIComponent(id), 'PATCH', draft)
      : request<Booking>(endpoint, 'POST', draft),
  remove: (id: string) => request<void>(endpoint + '/' + encodeURIComponent(id), 'DELETE'),
}
