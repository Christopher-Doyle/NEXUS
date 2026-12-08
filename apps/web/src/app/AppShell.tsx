import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppRoutes } from './AppRoutes'

const NAV_ITEMS = [
  { to: '/', label: 'Overview' },
  { to: '/tasks/new', label: 'New task' },
  { to: '/history', label: 'History' },
  { to: '/artifacts', label: 'Artifacts' },
  { to: '/settings', label: 'Settings' },
]

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <div className="app-shell">
      <aside className={`sidebar${menuOpen ? ' menu-open' : ''}`}>
        <div className="sidebar-top">
          <Link to="/" className="brand" onClick={closeMenu}>
            <span className="brand-mark">N</span>
            <span>
              NEXUS<small>Local operations</small>
            </span>
          </Link>
          <button
            type="button"
            className="menu-toggle"
            aria-controls="primary-nav"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? 'Close menu' : 'Open menu'}
          </button>
        </div>
        <nav id="primary-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <Link key={item.to} to={item.to} onClick={closeMenu}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">Local-first · Synthetic demo</div>
      </aside>
      <AppRoutes />
    </div>
  )
}
