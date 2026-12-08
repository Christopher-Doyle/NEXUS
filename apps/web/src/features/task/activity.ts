import { parseTimestamp } from '../../lib/format'
import type { Task } from '../../lib/api'

export const ACTIVITY_DAYS = 14
export const ACTIVITY_SAMPLE = 100

export type DayCount = { date: string; label: string; count: number }

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/**
 * Tasks created per local calendar day for the last 14 days, or null when the
 * sample cannot cover the whole window (more than 100 tasks, the oldest of
 * which is still inside it). A partial series is never drawn as if complete.
 */
export function tasksPerDay(
  tasks: Pick<Task, 'created_at'>[],
  total: number,
  now = new Date(),
): DayCount[] | null {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (ACTIVITY_DAYS - 1))
  const oldest = tasks.at(-1)
  if (total > tasks.length && oldest && parseTimestamp(oldest.created_at) >= start) return null
  const days: DayCount[] = Array.from({ length: ACTIVITY_DAYS }, (_, index) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index)
    return {
      date: dayKey(date),
      label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count: 0,
    }
  })
  const index = new Map(days.map((day, position) => [day.date, position]))
  for (const task of tasks) {
    const position = index.get(dayKey(parseTimestamp(task.created_at)))
    if (position !== undefined) days[position].count += 1
  }
  return days
}
