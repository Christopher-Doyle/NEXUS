/** Human-readable label for a persisted state name, e.g. `waiting_approval`. */
export function formatState(state: string): string {
  return state.replaceAll('_', ' ')
}

// ISO date-times with no `Z` or `±hh:mm` suffix. SQLite drops the offset of some
// stored columns (for example approval expiry), and the API stores UTC.
const NAIVE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/

/** Parses an API timestamp, reading one without an offset as UTC rather than local time. */
export function parseTimestamp(value: string): Date {
  return new Date(NAIVE_ISO.test(value) ? `${value}Z` : value)
}

/** Converts a stored UTC timestamp to the browser's locale at the display boundary. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return 'Unknown'
  const date = parseTimestamp(value)
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString()
}

const units = ['bytes', 'KB', 'MB', 'GB', 'TB']

/** Decimal units, matching how Ollama and most file managers report model sizes. */
export function formatBytes(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0)
    return 'Unknown'
  if (value < 1000) return `${value} bytes`
  let size = value
  let unit = 0
  while (size >= 1000 && unit < units.length - 1) {
    size /= 1000
    unit += 1
  }
  return `${size.toFixed(size >= 100 ? 0 : 1)} ${units[unit]}`
}

/** Elapsed time between two timestamps, e.g. `1.4 s` or `2 min 5 s`. */
export function formatDuration(start: string | null, end: string | null): string {
  if (!start || !end) return '—'
  const ms = parseTimestamp(end).getTime() - parseTimestamp(start).getTime()
  if (!Number.isFinite(ms) || ms < 0) return '—'
  if (ms < 1000) return `${ms} ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}
