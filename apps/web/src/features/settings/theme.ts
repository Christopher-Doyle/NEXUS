export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'nexus-theme'

/** Dark is the default; light persists per browser. */
export function storedTheme(): Theme {
  return window.localStorage.getItem(STORAGE_KEY) === 'light' ? 'light' : 'dark'
}

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function applyTheme(theme: Theme, persist = true): void {
  document.documentElement.dataset.theme = theme
  if (persist) window.localStorage.setItem(STORAGE_KEY, theme)
}
