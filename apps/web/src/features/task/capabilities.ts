import { FileSearch, FileText, FilePen, Globe, type LucideIcon } from 'lucide-react'
import type { TaskDraft } from '../../lib/api'

export type Capability = TaskDraft['capabilities'][number]

export type CapabilityInfo = {
  id: Capability
  title: string
  description: string
  risk: 'low' | 'high'
  approval: string
  icon: LucideIcon
  /** Required by the planner, so it cannot be switched off. */
  locked?: string
}

/** Mirrors the backend tool registry's risk levels and approval rules. */
export const CAPABILITIES: CapabilityInfo[] = [
  {
    id: 'read_file',
    title: 'Read selected files',
    description:
      'Reads up to five Markdown or text files you chose, 64 KiB each, inside the task folder.',
    risk: 'low',
    approval: 'Runs without approval',
    icon: FileText,
    locked: 'Required: every plan starts from your sources',
  },
  {
    id: 'search_local_docs',
    title: 'Search selected files',
    description: 'Finds literal text in the same files and returns at most 20 short excerpts.',
    risk: 'low',
    approval: 'Runs without approval',
    icon: FileSearch,
  },
  {
    id: 'write_report',
    title: 'Write a Markdown report',
    description: 'Creates one cited report in the NEXUS data folder. It never overwrites a file.',
    risk: 'high',
    approval: 'Stops for your approval of the exact filename',
    icon: FilePen,
    locked: 'Required: the report is the task’s output',
  },
  {
    id: 'fetch_url',
    title: 'Fetch public HTTPS text',
    description:
      'Downloads up to 64 KiB of text from a public HTTPS address. Private networks and redirects to other sites are blocked.',
    risk: 'high',
    approval: 'Stops for your approval of each exact URL',
    icon: Globe,
  },
]

export function capabilityInfo(id: string): CapabilityInfo | undefined {
  return CAPABILITIES.find((item) => item.id === id)
}
