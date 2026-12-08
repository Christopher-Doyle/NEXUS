import type { ReactNode } from 'react'
import { ShieldAlert, ShieldCheck, ShieldHalf, type LucideIcon } from 'lucide-react'
import { Icon } from './Icon'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

export function Badge({
  tone = 'neutral',
  icon,
  children,
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
}) {
  return (
    <span className={`badge badge--${tone}`}>
      {icon && <Icon icon={icon} size={14} weight="semibold" />}
      {children}
    </span>
  )
}

const RISK: Record<string, { tone: Tone; icon: LucideIcon; label: string }> = {
  low: { tone: 'success', icon: ShieldCheck, label: 'Low risk' },
  medium: { tone: 'warning', icon: ShieldHalf, label: 'Medium risk' },
  high: { tone: 'danger', icon: ShieldAlert, label: 'High risk' },
}

export function RiskBadge({ level }: { level: string }) {
  const risk = RISK[level] ?? { tone: 'neutral' as Tone, icon: ShieldHalf, label: `${level} risk` }
  return (
    <Badge tone={risk.tone} icon={risk.icon}>
      {risk.label}
    </Badge>
  )
}
