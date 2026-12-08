import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Icon } from '../../components/Icon'

export type CarouselItem = {
  id: string
  /** Spoken name of the card, used for the live announcement and position dots. */
  label: string
  content: ReactNode
}

/**
 * Horizontal, scroll-snapped card carousel.
 *
 * - Each card is a toggle button (`aria-pressed`) that selects it.
 * - Left/Right/Home/End move focus between cards; previous/next buttons and
 *   touch swipe (native scrolling) move the view.
 * - A polite live region announces the card in view, e.g. "qwen3.5, 2 of 4".
 */
export function Carousel({
  label,
  items,
  selectedId,
  onSelect,
}: {
  label: string
  items: CarouselItem[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const viewport = useRef<HTMLUListElement>(null)
  const cards = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = items.findIndex((item) => item.id === selectedId)
  const [current, setCurrent] = useState(() => Math.max(0, selectedIndex))
  // Edges come from the scroll position, not the card index: on a wide screen
  // the last cards are visible long before the last one can be centred.
  const [edges, setEdges] = useState({ start: true, end: true })
  const [announcement, setAnnouncement] = useState('')
  const frame = useRef(0)
  // The card a button or key press is moving to. While a smooth scroll is in
  // flight, intermediate positions must not overwrite it, or repeated presses
  // would restart from a card the view is only passing.
  const target = useRef<number | null>(null)

  /** Scroll only the carousel, never the page, so cards come into view in place. */
  const reveal = useCallback((index: number, align: 'center' | 'nearest') => {
    const element = viewport.current
    const item = cards.current[index]?.parentElement
    if (!element || !item) return
    const left = item.getBoundingClientRect().left - element.getBoundingClientRect().left
    const offset = element.scrollLeft + left
    const target =
      align === 'center'
        ? offset + item.offsetWidth / 2 - element.clientWidth / 2
        : left < 0
          ? offset
          : left + item.offsetWidth > element.clientWidth
            ? offset + item.offsetWidth - element.clientWidth
            : element.scrollLeft
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    element.scrollTo?.({ left: Math.max(0, target), behavior: reduce ? 'auto' : 'smooth' })
  }, [])

  const show = useCallback(
    (index: number, focus: boolean) => {
      const bounded = Math.min(items.length - 1, Math.max(0, index))
      target.current = bounded
      setCurrent(bounded)
      setAnnouncement(`${items[bounded]?.label}, ${bounded + 1} of ${items.length}`)
      if (focus) cards.current[bounded]?.focus({ preventScroll: true })
      reveal(bounded, 'center')
    },
    [items, reveal],
  )

  const measure = useCallback(() => {
    const element = viewport.current
    if (!element) return false
    const start = element.scrollLeft <= 1
    const end = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1
    setEdges((previous) =>
      previous.start === start && previous.end === end ? previous : { start, end },
    )
    return start || end
  }, [])

  // Keep the selected card in view when the selection changes from outside.
  useEffect(() => {
    if (selectedIndex >= 0) reveal(selectedIndex, 'nearest')
  }, [selectedIndex, reveal])

  useEffect(() => {
    const element = viewport.current
    if (!element) return
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [measure, items.length])

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  // Track the card nearest the centre while the user scrolls or swipes.
  function onScroll() {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const element = viewport.current
      if (!element) return
      const edge = measure()
      const box = element.getBoundingClientRect()
      const centre = box.left + element.clientWidth / 2
      let nearest = 0
      let distance = Infinity
      cards.current.forEach((card, index) => {
        const rect = card?.parentElement?.getBoundingClientRect()
        if (!rect) return
        const gap = Math.abs(rect.left + rect.width / 2 - centre)
        if (gap < distance) {
          distance = gap
          nearest = index
        }
      })
      if (target.current !== null) {
        if (nearest !== target.current && !edge) return
        target.current = null
      }
      setCurrent(nearest)
    })
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const index = cards.current.findIndex((card) => card === document.activeElement)
    if (index < 0) return
    const target: Record<string, number> = {
      ArrowRight: index + 1,
      ArrowLeft: index - 1,
      Home: 0,
      End: items.length - 1,
    }
    if (!(event.key in target)) return
    event.preventDefault()
    show(target[event.key], true)
  }

  const atStart = edges.start
  const atEnd = edges.end

  return (
    <section className="carousel" aria-roledescription="carousel" aria-label={label}>
      <div className="carousel__controls">
        <button
          type="button"
          className="icon-button"
          aria-label="Previous card"
          disabled={atStart}
          onClick={() => show(current - 1, false)}
        >
          <Icon icon={ChevronLeft} size={20} weight="semibold" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Next card"
          disabled={atEnd}
          onClick={() => show(current + 1, false)}
        >
          <Icon icon={ChevronRight} size={20} weight="semibold" />
        </button>
      </div>
      <ul
        ref={viewport}
        className={`carousel__viewport${atStart ? ' at-start' : ''}${atEnd ? ' at-end' : ''}`}
        onScroll={onScroll}
        onPointerDown={() => (target.current = null)}
        onWheel={() => (target.current = null)}
      >
        {items.map((item, index) => (
          <li
            key={item.id}
            className="carousel__item"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${items.length}`}
          >
            <button
              ref={(node) => {
                cards.current[index] = node
              }}
              type="button"
              className="model-card"
              aria-pressed={item.id === selectedId}
              onClick={() => {
                onSelect(item.id)
                setCurrent(index)
              }}
              onFocus={() => setCurrent(index)}
              onKeyDown={onKeyDown}
            >
              {item.content}
            </button>
          </li>
        ))}
      </ul>
      <div className="carousel__dots" aria-hidden="true">
        {items.map((item, index) => (
          <button
            key={item.id}
            type="button"
            tabIndex={-1}
            className={`carousel__dot${index === current ? ' is-current' : ''}`}
            onClick={() => show(index, false)}
          />
        ))}
      </div>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
    </section>
  )
}
