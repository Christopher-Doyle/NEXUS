import type { HTMLAttributes, ReactNode } from 'react'

type CardProps = HTMLAttributes<HTMLElement> & {
  as?: 'section' | 'article' | 'div' | 'aside'
  tone?: 'default' | 'inset' | 'hold'
}

export function Card({ as: Tag = 'section', tone = 'default', className, ...props }: CardProps) {
  return (
    <Tag className={['card', `card--${tone}`, className].filter(Boolean).join(' ')} {...props} />
  )
}

export function CardHeader({
  title,
  description,
  actions,
  level = 2,
  id,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  level?: 2 | 3
  id?: string
}) {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <header className="card-header">
      <div className="card-header__text">
        <Heading id={id} className="card-header__title">
          {title}
        </Heading>
        {description && <p className="card-header__description">{description}</p>}
      </div>
      {actions && <div className="card-header__actions">{actions}</div>}
    </header>
  )
}
