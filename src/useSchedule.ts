import { useQuery } from '@tanstack/react-query'
import { api } from './api/bookings'

export const scheduleKey = (date: string) => ['bookings', date]
export function useSchedule(date: string, enabled = true) {
  return useQuery({
    queryKey: scheduleKey(date),
    queryFn: () => api.list(date),
    enabled,
    staleTime: 15_000,
  })
}
