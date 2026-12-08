import type { TaskDraft } from '../../lib/api'
import type { Capability } from './capabilities'

export const MAX_INPUT_FILES = 5
export const MAX_INPUT_BYTES = 65536
const SAFE_INPUT_NAME = /^[a-zA-Z0-9_-]+\.(md|txt)$/

export type TaskFormValues = {
  goal: string
  constraints: string
  success: string
  workspace: string
  network: boolean
  files: File[]
  /** Search is optional; read and write are always granted (the planner needs both). */
  search?: boolean
}

/** Client-side mirror of the API's input rules; the server remains authoritative. */
export function validateTaskInputs(values: Pick<TaskFormValues, 'workspace' | 'files'>): string {
  if (values.workspace && values.files.length) return 'Choose a folder or attach files, not both.'
  if (
    values.files.length > MAX_INPUT_FILES ||
    values.files.some((file) => file.size > MAX_INPUT_BYTES || !SAFE_INPUT_NAME.test(file.name))
  ) {
    return 'Attach up to five Markdown or text files, each at most 64 KiB, with simple names.'
  }
  return ''
}

export async function buildTaskDraft(values: TaskFormValues): Promise<TaskDraft> {
  const input_files = await Promise.all(
    values.files.map(async (file) => ({ name: file.name, content: await file.text() })),
  )
  return {
    goal: values.goal,
    constraints: values.constraints
      .split('\n')
      .map((value) => value.trim())
      .filter(Boolean),
    success_criteria: values.success || null,
    capabilities: [
      'read_file',
      ...(values.search === false ? [] : (['search_local_docs'] as Capability[])),
      'write_report',
      ...(values.network ? (['fetch_url'] as Capability[]) : []),
    ],
    network_access: values.network,
    workspace_path: values.workspace || null,
    input_files,
  }
}
