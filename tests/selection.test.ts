import { it, expect } from 'vitest'
import { selectRange } from '../src/selection'

const gap = { start: 600, end: 780 }

it.each([
  [600, 720, 600, 720],
  [720, 600, 600, 720],
  [615, 645, 600, 660],
  [615, 618, 600, 630],
  [610, 810, 600, 720],
  [765, 500, 660, 780],
  [735, 820, 720, 780],
  [655, 550, 600, 660],
])('drag %i to %i stays inside the free window', (origin, pointer, start, end) => {
  expect(selectRange(gap, origin, pointer)).toMatchObject({ start, end })
})

it('does not round away a short opening on irregular boundaries', () => {
  expect(selectRange({ start: 675, end: 705 }, 684, 875)).toMatchObject({ start: 675, end: 705 })
})
