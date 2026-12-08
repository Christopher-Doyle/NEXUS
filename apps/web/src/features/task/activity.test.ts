import { expect, test } from 'vitest'
import { ACTIVITY_DAYS, tasksPerDay } from './activity'

const now = new Date(2026, 11, 9, 15, 0)
const at = (day: number, hour = 10) => ({ created_at: new Date(2026, 11, day, hour).toISOString() })

test('counts tasks per local day across the 14-day window', () => {
  const days = tasksPerDay([at(9), at(9, 8), at(1), at(24 - 30)], 4, now)!
  expect(days).toHaveLength(ACTIVITY_DAYS)
  expect(days.at(-1)!.count).toBe(2)
  expect(days.find((day) => day.date === '2026-12-01')!.count).toBe(1)
  expect(days.reduce((sum, day) => sum + day.count, 0)).toBe(3)
})

test('returns null when the sample cannot cover the whole window', () => {
  const sample = Array.from({ length: 100 }, () => at(8))
  expect(tasksPerDay(sample, 250, now)).toBeNull()
})

test('a full sample that reaches past the window is still complete', () => {
  const sample = [...Array.from({ length: 99 }, () => at(8)), at(-20)]
  expect(tasksPerDay(sample, 250, now)).not.toBeNull()
})
