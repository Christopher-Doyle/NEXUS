import { useId } from 'react'
import { Disclosure } from '../../components/Disclosure'
import { plural } from '../../lib/format'
import type { DayCount } from './activity'

/**
 * Hand-built SVG bar chart of tasks created per day. The SVG has a text
 * summary; the exact values are available as a table in a disclosure.
 */
export function ActivityChart({ days }: { days: DayCount[] }) {
  const titleId = useId()
  const max = Math.max(1, ...days.map((day) => day.count))
  const total = days.reduce((sum, day) => sum + day.count, 0)
  const busiest = days.reduce((best, day) => (day.count > best.count ? day : best), days[0])
  const width = 560
  const height = 132
  const gap = 6
  const bar = (width - gap * (days.length - 1)) / days.length
  const ticks = [0, Math.ceil(max / 2), max].filter(
    (value, index, all) => all.indexOf(value) === index,
  )

  return (
    <figure className="activity">
      <svg
        className="activity__chart"
        viewBox={`0 0 ${width} ${height + 22}`}
        role="img"
        aria-labelledby={titleId}
        preserveAspectRatio="none"
      >
        <title id={titleId}>
          {`${plural(total, 'task')} created in the last ${days.length} days. Busiest day: ${busiest.label} with ${plural(busiest.count, 'task')}.`}
        </title>
        {ticks.map((tick) => {
          const y = height - (tick / max) * (height - 8)
          return <line key={tick} x1="0" x2={width} y1={y} y2={y} className="activity__grid" />
        })}
        {days.map((day, index) => {
          const h = day.count ? Math.max(3, (day.count / max) * (height - 8)) : 0
          const x = index * (bar + gap)
          return (
            <g key={day.date}>
              {day.count === 0 ? (
                <rect
                  x={x}
                  y={height - 2}
                  width={bar}
                  height={2}
                  rx={1}
                  className="activity__zero"
                />
              ) : (
                <rect
                  x={x}
                  y={height - h}
                  width={bar}
                  height={h}
                  rx={3}
                  className="activity__bar"
                />
              )}
              {(index === 0 ||
                index === days.length - 1 ||
                index === Math.floor(days.length / 2)) && (
                <text
                  // Edge labels align to the chart edge so they are never clipped.
                  x={index === 0 ? x : index === days.length - 1 ? x + bar : x + bar / 2}
                  y={height + 16}
                  textAnchor={index === 0 ? 'start' : index === days.length - 1 ? 'end' : 'middle'}
                  className="activity__axis"
                >
                  {day.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <figcaption className="activity__caption">
        Tasks created per day, local time. Scale 0–{max}. Days with no tasks show a flat line.
      </figcaption>
      <Disclosure title="Show the data as a table">
        <table className="mini-table">
          <caption className="sr-only">Tasks created per day</caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" className="align-end">
                Tasks
              </th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <td>{day.label}</td>
                <td className="align-end numeric">{day.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </figure>
  )
}
