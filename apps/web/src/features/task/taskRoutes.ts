import type { Task } from '../../lib/api'

const PLANNING_STATES = ['draft', 'review_required']

/** Tasks still being planned open plan review; everything else opens the cockpit. */
export function taskPath(task: Pick<Task, 'id' | 'state'>): string {
  return `/tasks/${task.id}/${PLANNING_STATES.includes(task.state) ? 'plan' : 'run'}`
}

export const DELETABLE_STATES = ['draft', 'review_required', 'completed', 'failed', 'cancelled']
export const TERMINAL_STATES = ['completed', 'failed', 'cancelled']
export const TASK_STATES = [
  'draft',
  'planning',
  'review_required',
  'queued',
  'running',
  'waiting_approval',
  'pausing',
  'paused',
  'failed',
  'cancelled',
  'completed',
]
