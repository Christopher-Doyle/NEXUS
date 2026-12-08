/** Human-readable label for a persisted state name, e.g. `waiting_approval`. */
export function formatState(state: string): string {
  return state.replace('_', ' ')
}

/** Converts a stored UTC timestamp to the browser's locale at the display boundary. */
export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString()
}
