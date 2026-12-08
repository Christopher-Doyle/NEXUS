import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Icon } from './Icon'

export type TabItem = {
  id: string
  label: string
  icon?: LucideIcon
  /** Small count shown after the label, e.g. number of receipts. */
  count?: number
  panel: ReactNode
}

/**
 * WAI-ARIA tabs with automatic activation: arrow keys move between tabs,
 * Home/End jump to the ends, and only the selected tab is in the tab order.
 */
export function Tabs({
  label,
  items,
  value,
  onChange,
}: {
  label: string
  items: TabItem[]
  value: string
  onChange: (id: string) => void
}) {
  const base = useId()
  const refs = useRef<Record<string, HTMLButtonElement | null>>({})
  const selected = items.some((item) => item.id === value) ? value : items[0]?.id

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = items.findIndex((item) => item.id === selected)
    const keys: Record<string, number> = {
      ArrowRight: (index + 1) % items.length,
      ArrowLeft: (index - 1 + items.length) % items.length,
      Home: 0,
      End: items.length - 1,
    }
    if (!(event.key in keys)) return
    event.preventDefault()
    const next = items[keys[event.key]]
    onChange(next.id)
    refs.current[next.id]?.focus()
  }

  return (
    <div className="tabs">
      <div className="tabs__list" role="tablist" aria-label={label}>
        {items.map((item) => {
          const active = item.id === selected
          return (
            <button
              key={item.id}
              ref={(node) => {
                refs.current[item.id] = node
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${item.id}`}
              aria-selected={active}
              aria-controls={`${base}-panel-${item.id}`}
              tabIndex={active ? 0 : -1}
              className="tabs__tab"
              onClick={() => onChange(item.id)}
              onKeyDown={onKeyDown}
            >
              {item.icon && <Icon icon={item.icon} size={16} weight="semibold" />}
              {item.label}
              {item.count !== undefined && <span className="tabs__count">{item.count}</span>}
            </button>
          )
        })}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          aria-labelledby={`${base}-tab-${item.id}`}
          hidden={item.id !== selected}
          // The WAI-ARIA tabs pattern makes the panel focusable so keyboard users
          // reach panels whose content starts with text rather than a control.
          // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          className="tabs__panel"
        >
          {item.id === selected && item.panel}
        </div>
      ))}
    </div>
  )
}
