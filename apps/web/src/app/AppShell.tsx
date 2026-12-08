import { useEffect, useRef, useState } from 'react'
import {
  Archive,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { AppRoutes } from './AppRoutes'
import { Breadcrumbs } from './Breadcrumbs'
import { StatusPills } from './StatusPills'
import { useSystemStatus } from './systemStatus'

const NAV_ITEMS: { to: string; label: string; icon: LucideIcon; end?: boolean }[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/tasks/new', label: 'New task', icon: Plus },
  { to: '/history', label: 'History', icon: History },
  { to: '/artifacts', label: 'Artifacts', icon: Archive },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const COLLAPSE_KEY = 'nexus-sidebar'

function BrandMark() {
  // A gate: two uprights and a closing bar, the approval boundary NEXUS enforces.
  return (
    <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="8" className="brand__mark-bg" />
      <path d="M10 23V9M22 23V9M10 16h12" className="brand__mark-line" />
      <circle cx="16" cy="16" r="2.25" className="brand__mark-dot" />
    </svg>
  )
}

export function AppShell() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(
    () => window.localStorage.getItem(COLLAPSE_KEY) === 'collapsed',
  )
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)
  const firstRender = useRef(true)
  const toggle = useRef<HTMLButtonElement>(null)
  const { health } = useSystemStatus()

  // Move focus to the new page on client-side navigation so screen readers announce it.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    main.current?.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        toggle.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  function setCollapse(next: boolean) {
    setCollapsed(next)
    window.localStorage.setItem(COLLAPSE_KEY, next ? 'collapsed' : 'expanded')
  }

  return (
    <div
      className={`shell${collapsed ? ' shell--collapsed' : ''}${menuOpen ? ' shell--menu-open' : ''}`}
    >
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className="sidebar" aria-label="Application">
        <div className="sidebar__brand">
          <BrandMark />
          <span className="brand__text">
            <span className="brand__name">NEXUS</span>
            <span className="brand__tagline">Local operations</span>
          </span>
        </div>
        <nav id="primary-nav" aria-label="Primary navigation" className="sidebar__nav">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className="nav-link"
                  title={collapsed ? item.label : undefined}
                  onClick={() => setMenuOpen(false)}
                >
                  <Icon icon={item.icon} size={19} weight="semibold" />
                  <span className="nav-link__label">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar__foot">
          <p className="sidebar__version">
            <span className="nav-link__label">
              Loopback only
              {health.data?.version && (
                <>
                  {' '}
                  <span className="mono">v{health.data.version}</span>
                </>
              )}
            </span>
          </p>
          <button
            type="button"
            className="icon-button icon-button--ghost sidebar__collapse"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-controls="primary-nav"
            onClick={() => setCollapse(!collapsed)}
          >
            <Icon icon={collapsed ? PanelLeftOpen : PanelLeftClose} size={19} />
          </button>
        </div>
      </aside>
      <button
        type="button"
        className="menu-scrim"
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setMenuOpen(false)}
      />
      <div className="shell__body">
        <header className="topbar">
          <button
            ref={toggle}
            type="button"
            className="icon-button topbar__menu"
            aria-controls="primary-nav"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon icon={menuOpen ? X : Menu} size={20} weight="semibold" />
          </button>
          <Breadcrumbs />
          <StatusPills />
        </header>
        <main id="main" ref={main} tabIndex={-1} className="main">
          <AppRoutes />
        </main>
      </div>
    </div>
  )
}
