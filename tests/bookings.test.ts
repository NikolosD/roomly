import { describe, expect, it } from 'vitest'
import { conflict, isDay, newDraft, openings, validate } from '../src/bookings'
import { shiftDay } from '../src/dates'

const now = new Date(2026, 11, 19, 10, 15)
const date = '2026-12-20'
const today = '2026-12-19'
const meeting = { date, start: '10:00', end: '11:00', id: 'existing' }

describe('business hours and duration', () => {
  it.each([
    ['09:00', '09:30', true],
    ['16:00', '18:00', true],
    ['10:15', '10:45', true],
    ['08:59', '10:00', false],
    ['17:00', '18:01', false],
    ['10:00', '10:00', false],
    ['12:00', '11:00', false],
    ['12:00', '12:29', false],
    ['12:00', '14:01', false],
    ['12:60', '13:30', false],
    ['9:00', '10:00', false],
    ['', '', false],
  ])('%s – %s valid=%s', (start, end, valid) => {
    expect(validate({ date, start, end }, now) === undefined).toBe(valid)
  })
  it('does not allow dates that roll over', () => {
    expect(isDay('2026-02-29')).toBe(false)
    expect(isDay('2028-02-29')).toBe(true)
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01')
  })
  it('blocks previous days and minutes, permits the current minute', () => {
    expect(validate({ ...meeting, date: '2026-12-18' }, now)).toBeTruthy()
    expect(validate({ ...meeting, date: today, start: '10:14' }, now)).toBeTruthy()
    expect(validate({ ...meeting, date: today, start: '10:15' }, now)).toBeUndefined()
  })
})

describe('overlap', () => {
  it.each([
    ['09:00', '10:00', false],
    ['11:00', '12:00', false],
    ['09:30', '10:01', true],
    ['10:59', '11:30', true],
    ['09:30', '11:30', true],
    ['10:10', '10:40', true],
    ['10:00', '11:00', true],
  ])('%s – %s conflict=%s', (start, end, expected) => {
    expect(Boolean(conflict([meeting], { date, start, end }))).toBe(expected)
  })
  it('ignores the edited booking but checks other bookings on the target date', () => {
    expect(conflict([meeting], meeting, meeting.id)).toBeUndefined()
    expect(conflict([meeting], { ...meeting, date: today })).toBeUndefined()
    expect(conflict([meeting], meeting, 'another')).toBe(meeting)
  })
})

describe('bookable gaps', () => {
  it('excludes past days and short gaps', () => {
    expect(openings([], today, new Date(2026, 11, 19, 17, 31))).toEqual([])
    expect(openings([], '2026-12-18', now)).toEqual([])
    expect(openings([{ ...meeting, date: today, start: '10:35' }], today, now)).toEqual([
      { start: 660, end: 1080 },
    ])
  })
  it('preserves a 30 minute slot between non-rounded times', () => {
    const gap = openings([{ ...meeting, date: today, start: '10:45' }], today, now)[0]
    expect(newDraft(today, gap)).toMatchObject({ start: '10:15', end: '10:45' })
  })
})
