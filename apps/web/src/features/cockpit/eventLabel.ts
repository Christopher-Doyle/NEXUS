import type { JournalEvent } from '../../lib/api'

export function eventLabel(event: JournalEvent): string {
  if (event.type === 'task_state') return `Task ${String(event.payload.state).replaceAll('_', ' ')}`
  if (event.type === 'step_completed')
    return `${String(event.payload.tool_name).replaceAll('_', ' ')} completed`
  if (event.type === 'approval_decided') return `Action ${String(event.payload.decision)}`
  if (event.type === 'task_timeout') return 'Task execution deadline reached'
  return event.type.replaceAll('_', ' ')
}

export type SearchResult = {
  matches?: { source: string; line: number; excerpt: string }[]
  truncated?: boolean
}
