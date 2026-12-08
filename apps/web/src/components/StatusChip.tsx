import { formatState } from '../lib/format'

export function StatusChip({ state }: { state: string }) {
  return <span className={`chip ${state}`}>{formatState(state)}</span>
}
