import type { LucideIcon } from 'lucide-react'

type IconProps = {
  icon: LucideIcon
  /** Pixel size; defaults to the 1.125em of 16px body text. */
  size?: number
  /** Match the weight of the adjacent label: regular text or semibold labels and buttons. */
  weight?: 'regular' | 'semibold'
  className?: string
  label?: string
}

const STROKE = { regular: 1.75, semibold: 2.1 }

/** Lucide icon whose stroke width tracks the neighbouring text weight. Decorative unless labelled. */
export function Icon({ icon: Glyph, size = 18, weight = 'regular', className, label }: IconProps) {
  return (
    <Glyph
      size={size}
      strokeWidth={STROKE[weight]}
      absoluteStrokeWidth={false}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      focusable="false"
    />
  )
}
