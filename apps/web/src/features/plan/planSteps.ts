import type { Step } from '../../lib/api'

export const MAX_PLAN_STEPS = 12

export function argumentLabel(tool: Step['tool_name']): string {
  if (tool === 'read_file') return 'Relative file path'
  if (tool === 'search_local_docs') return 'Search text'
  if (tool === 'fetch_url') return 'Public HTTPS URL'
  return 'Report filename'
}

export function argumentValue(step: Step): string {
  if (step.tool_name === 'read_file') return step.args.path || ''
  if (step.tool_name === 'search_local_docs') return step.args.query || ''
  if (step.tool_name === 'fetch_url') return step.args.url || ''
  return step.args.filename || ''
}

export function argumentsFor(tool: Step['tool_name'], value: string): Step['args'] {
  if (tool === 'read_file') return { path: value }
  if (tool === 'search_local_docs') return { query: value }
  if (tool === 'fetch_url') return { url: value }
  return { filename: value }
}

/** Steps with dependencies keep their position; only independent neighbours swap. */
export function canMove(steps: Step[], index: number, direction: -1 | 1): boolean {
  const target = index + direction
  if (target < 0 || target >= steps.length) return false
  return steps[index].dependencies.length === 0 && steps[target].dependencies.length === 0
}

export function moveStep(steps: Step[], index: number, direction: -1 | 1): Step[] {
  if (!canMove(steps, index, direction)) return steps
  const next = [...steps]
  const target = index + direction
  ;[next[index], next[target]] = [next[target], next[index]]
  return next
}

/** Inserts a new first step and shifts every existing ordinal and dependency by one. */
export function prependStep(
  steps: Step[],
  step: Pick<Step, 'description' | 'tool_name' | 'args' | 'risk_level'>,
): Step[] {
  if (steps.length >= MAX_PLAN_STEPS) return steps
  const created: Step = {
    ...step,
    id: crypto.randomUUID(),
    ordinal: 1,
    args_hash: '',
    state: 'pending',
    dependencies: [],
  }
  return [
    created,
    ...steps.map((item) => ({
      ...item,
      ordinal: item.ordinal + 1,
      dependencies: item.dependencies.map((number) => number + 1),
    })),
  ]
}

export const SEARCH_STEP = {
  description: 'Search selected text files',
  tool_name: 'search_local_docs',
  args: { query: '' },
  risk_level: 'low',
} as const satisfies Pick<Step, 'description' | 'tool_name' | 'args' | 'risk_level'>

export const FETCH_STEP = {
  description: 'Fetch approved public HTTPS text',
  tool_name: 'fetch_url',
  args: { url: '' },
  risk_level: 'high',
} as const satisfies Pick<Step, 'description' | 'tool_name' | 'args' | 'risk_level'>
