import type { CSSProperties } from 'react'
import { emblemSpec } from './emblem'

/** Generated geometric mark for an Ollama model family. Decorative: the name is shown beside it. */
export function ModelEmblem({ name, size = 56 }: { name: string; size?: number }) {
  const spec = emblemSpec(name)
  return (
    <svg
      className="emblem"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      style={{ '--emblem-hue': spec.hue } as CSSProperties}
      data-motif={spec.motif}
      data-sides={spec.sides}
    >
      <path d={spec.outer} className="emblem__outer" />
      {spec.motif !== 'orbit' && spec.motif !== 'spokes' && (
        <path d={spec.inner} className="emblem__inner" />
      )}
      {spec.spokes && <path d={spec.spokes} className="emblem__line" />}
      {spec.dots.map((dot, index) => (
        <circle key={index} cx={dot.x} cy={dot.y} r={2.4} className="emblem__dot" />
      ))}
      <text
        x="32"
        y="32"
        className="emblem__monogram"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {spec.monogram}
      </text>
    </svg>
  )
}

/** The deterministic planner's mark: a fixed 3-step route through a grid. */
export function DemoEmblem({ size = 56 }: { size?: number }) {
  const cells = [12, 26, 40, 54]
  return (
    <svg
      className="emblem emblem--demo"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="56" height="56" rx="12" className="emblem__outer" />
      {cells.flatMap((x) =>
        cells.map((y) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} className="emblem__grid" />
        )),
      )}
      <path d="M12 40 L26 40 L26 26 L40 26 L40 12 L54 12" className="emblem__route" />
      <circle cx="12" cy="40" r="3.4" className="emblem__dot" />
      <circle cx="54" cy="12" r="3.4" className="emblem__dot" />
    </svg>
  )
}
