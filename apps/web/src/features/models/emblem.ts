/**
 * Original, deterministic emblems for model families.
 *
 * Every mark is generated from the family name alone: a 32-bit FNV-1a hash
 * picks the outer polygon, its rotation, an inner motif and a hue. No vendor
 * artwork is used or imitated; two families can only share a mark by hash
 * collision, and the family name is always shown beside it.
 */

export function fnv1a(text: string): number {
  let hash = 0x811c9dc5
  for (const char of text.toLowerCase()) {
    hash ^= char.codePointAt(0)!
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash >>> 0
}

export type Motif = 'rings' | 'spokes' | 'orbit' | 'nested'

export type EmblemSpec = {
  sides: number
  rotation: number
  motif: Motif
  hue: number
  monogram: string
  outer: string
  inner: string
  dots: { x: number; y: number }[]
  spokes: string
}

const MOTIFS: Motif[] = ['rings', 'spokes', 'orbit', 'nested']
const CENTRE = 32

function polygon(sides: number, radius: number, rotation: number): { x: number; y: number }[] {
  return Array.from({ length: sides }, (_, index) => {
    const angle = ((rotation + (360 / sides) * index - 90) * Math.PI) / 180
    return { x: CENTRE + radius * Math.cos(angle), y: CENTRE + radius * Math.sin(angle) }
  })
}

const path = (points: { x: number; y: number }[]) =>
  points
    .map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`)
    .join(' ') + ' Z'

/** First letter plus the first digit (or second letter): `qwen3.5` -> `Q3`, `mistral` -> `MI`. */
export function monogram(name: string): string {
  const clean = name.replace(/[^a-z0-9]/gi, '')
  if (!clean) return '?'
  const digit = clean.slice(1).match(/\d/)
  return (clean[0] + (digit ? digit[0] : (clean[1] ?? ''))).toUpperCase()
}

export function emblemSpec(name: string): EmblemSpec {
  const hash = fnv1a(name)
  const sides = 3 + (hash % 6)
  const rotation = (hash >>> 3) % (360 / sides)
  const motif = MOTIFS[(hash >>> 9) % MOTIFS.length]
  // Hue avoids the amber band reserved for approvals (55–95).
  const rawHue = (hash >>> 12) % 320
  const hue = rawHue >= 55 ? rawHue + 40 : rawHue
  const outerPoints = polygon(sides, 27, rotation)
  const innerSides = motif === 'nested' ? Math.max(3, sides - 1) : sides
  const innerRotation = motif === 'nested' ? rotation + 180 / sides : rotation
  return {
    sides,
    rotation,
    motif,
    hue,
    monogram: monogram(name),
    outer: path(outerPoints),
    inner: path(polygon(innerSides, motif === 'rings' ? 19 : 17, innerRotation)),
    dots: motif === 'orbit' ? polygon(sides, 22, rotation + 180 / sides) : [],
    spokes:
      motif === 'spokes'
        ? outerPoints
            .map((point) => {
              const inner = {
                x: CENTRE + (point.x - CENTRE) * 0.62,
                y: CENTRE + (point.y - CENTRE) * 0.62,
              }
              return `M${inner.x.toFixed(2)} ${inner.y.toFixed(2)} L${point.x.toFixed(2)} ${point.y.toFixed(2)}`
            })
            .join(' ')
        : '',
  }
}
