import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { Icon } from './Icon'

/**
 * A foldable section: a real button with aria-expanded controlling the content.
 * The content is not a region landmark, so stacked sections do not flood the
 * landmark list.
 * Used on its own or stacked as an accordion where each section folds independently.
 */
export function Disclosure({
  title,
  summary,
  children,
  defaultOpen = false,
  open: controlledOpen,
  onOpenChange,
  headingLevel,
  className,
}: {
  title: ReactNode
  /** Short text shown beside the title while folded, e.g. the current value. */
  summary?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Wrap the trigger in a heading when the section is part of the page outline. */
  headingLevel?: 2 | 3 | 4
  className?: string
}) {
  const id = useId()
  const [uncontrolled, setUncontrolled] = useState(defaultOpen)
  const open = controlledOpen ?? uncontrolled
  const toggle = () => {
    setUncontrolled(!open)
    onOpenChange?.(!open)
  }
  const trigger = (
    <button
      type="button"
      className="disclosure__trigger"
      aria-expanded={open}
      aria-controls={`${id}-content`}
      id={`${id}-trigger`}
      onClick={toggle}
    >
      <Icon icon={ChevronDown} size={18} weight="semibold" className="disclosure__chevron" />
      <span className="disclosure__title">{title}</span>
      {summary && <span className="disclosure__summary">{summary}</span>}
    </button>
  )
  const Heading = headingLevel ? (`h${headingLevel}` as const) : null
  return (
    <div className={['disclosure', open ? 'is-open' : '', className].filter(Boolean).join(' ')}>
      {Heading ? <Heading className="disclosure__heading">{trigger}</Heading> : trigger}
      <div id={`${id}-content`} className="disclosure__content" hidden={!open}>
        {children}
      </div>
    </div>
  )
}

/** A stack of independent disclosures that share one border treatment. */
export function Accordion({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="accordion" aria-label={label} role={label ? 'group' : undefined}>
      {children}
    </div>
  )
}
