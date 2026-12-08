import {
  Ban,
  CircleCheck,
  CircleDashed,
  CirclePause,
  CircleX,
  Hand,
  Hourglass,
  LoaderCircle,
  PencilLine,
  type LucideIcon,
} from 'lucide-react'
import { formatState } from '../lib/format'
import { Icon } from './Icon'

/** Maps every persisted task and step state to one of six semantic status colours. */
const STATES: Record<string, { tone: string; icon: LucideIcon }> = {
  draft: { tone: 'queued', icon: PencilLine },
  planning: { tone: 'running', icon: LoaderCircle },
  review_required: { tone: 'queued', icon: PencilLine },
  pending: { tone: 'queued', icon: CircleDashed },
  queued: { tone: 'queued', icon: Hourglass },
  running: { tone: 'running', icon: LoaderCircle },
  pausing: { tone: 'running', icon: CirclePause },
  paused: { tone: 'cancelled', icon: CirclePause },
  waiting_approval: { tone: 'approval', icon: Hand },
  needs_review: { tone: 'approval', icon: Hand },
  completed: { tone: 'completed', icon: CircleCheck },
  approved: { tone: 'completed', icon: CircleCheck },
  failed: { tone: 'failed', icon: CircleX },
  rejected: { tone: 'failed', icon: CircleX },
  cancelled: { tone: 'cancelled', icon: Ban },
  skipped: { tone: 'cancelled', icon: Ban },
}

export function statusTone(state: string): string {
  return STATES[state]?.tone ?? 'cancelled'
}

export function StatusChip({ state, size = 'md' }: { state: string; size?: 'sm' | 'md' }) {
  const meta = STATES[state] ?? { tone: 'cancelled', icon: CircleDashed }
  return (
    <span className={`chip chip--${meta.tone} chip--${size}`} data-state={state}>
      <Icon
        icon={meta.icon}
        size={size === 'sm' ? 13 : 15}
        weight="semibold"
        className={meta.icon === LoaderCircle ? 'spin' : undefined}
      />
      {formatState(state)}
    </span>
  )
}
