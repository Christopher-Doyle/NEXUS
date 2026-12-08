import type { ReactNode } from 'react'

export function PageHeader({
  title,
  description,
  action,
  meta,
}: {
  title: string
  description: ReactNode
  action?: ReactNode
  meta?: ReactNode
}) {
  return (
    <header className="page-header">
      <div className="page-header__text">
        <h1 className="page-header__title">{title}</h1>
        <p className="page-header__description">{description}</p>
        {meta && <div className="page-header__meta">{meta}</div>}
      </div>
      {action && <div className="page-header__action">{action}</div>}
    </header>
  )
}
