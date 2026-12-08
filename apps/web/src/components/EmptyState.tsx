import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'

export function EmptyState({
  icon,
  title,
  children,
  action,
  tone = 'neutral',
  role,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
  tone?: 'neutral' | 'warning' | 'danger'
  role?: 'alert'
}) {
  return (
    <div className={`empty-state empty-state--${tone}`} role={role}>
      <span className="empty-state__icon">
        <Icon icon={icon} size={22} />
      </span>
      <div className="empty-state__body">
        <p className="empty-state__title">{title}</p>
        {children && <div className="empty-state__text">{children}</div>}
        {action && <div className="empty-state__action">{action}</div>}
      </div>
    </div>
  )
}
