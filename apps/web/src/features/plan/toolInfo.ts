import { FilePen, FileSearch, FileText, Globe, Wrench, type LucideIcon } from 'lucide-react'
import type { Step } from '../../lib/api'

const TOOLS: Record<string, { label: string; icon: LucideIcon; approval: boolean }> = {
  read_file: { label: 'Read file', icon: FileText, approval: false },
  search_local_docs: { label: 'Search files', icon: FileSearch, approval: false },
  write_report: { label: 'Write report', icon: FilePen, approval: true },
  fetch_url: { label: 'Fetch HTTPS text', icon: Globe, approval: true },
}

export function toolInfo(tool: string) {
  return TOOLS[tool] ?? { label: tool.replaceAll('_', ' '), icon: Wrench, approval: true }
}

/** Plain-language description of the exact action a step will take. */
export function stepTarget(step: Pick<Step, 'tool_name' | 'args'>): string {
  if (step.tool_name === 'read_file') return step.args.path || 'no file chosen'
  if (step.tool_name === 'search_local_docs')
    return step.args.query ? `“${step.args.query}”` : 'no search text'
  if (step.tool_name === 'fetch_url') return step.args.url || 'no URL entered'
  return step.args.filename || 'no filename'
}
