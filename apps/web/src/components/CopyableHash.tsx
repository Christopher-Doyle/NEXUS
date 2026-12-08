import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { Icon } from './Icon'

/** First and last characters of a long digest, e.g. `3f9a12…c07be1`. */
export function truncateMiddle(value: string, keep = 6): string {
  return value.length <= keep * 2 + 1 ? value : `${value.slice(0, keep)}…${value.slice(-keep)}`
}

/**
 * Shows a truncated hash in mono with a copy button. The full value is in the
 * title and in the copy button's accessible name context.
 */
export function CopyableHash({
  value,
  label = 'SHA-256',
  keep = 6,
}: {
  value: string
  label?: string
  keep?: number
}) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <span className="hash">
      <code className="hash__value" title={value}>
        <span className="sr-only">{label} </span>
        {truncateMiddle(value, keep)}
      </code>
      <button
        type="button"
        className="icon-button icon-button--ghost hash__copy"
        aria-label={copied ? `${label} copied` : `Copy full ${label}`}
        onClick={() => void copy()}
      >
        <span className={`icon-swap${copied ? ' is-swapped' : ''}`} aria-hidden="true">
          <Icon icon={Copy} size={16} className="icon-swap__a" />
          <Icon icon={Check} size={16} weight="semibold" className="icon-swap__b" />
        </span>
      </button>
    </span>
  )
}
