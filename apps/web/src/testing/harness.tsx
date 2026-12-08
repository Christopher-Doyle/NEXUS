/**
 * Development-only page that mounts shared components in isolation so
 * Playwright can exercise them in a real browser (e2e/components.spec.ts).
 * Served by the Vite dev server at /harness/components.html; never part of
 * the production build, which only bundles index.html.
 */
import React from 'react'
import ReactDOM from 'react-dom/client'
import { ComponentHarness } from './ComponentHarness'
import '../styles/tokens.css'
import '../styles/base.css'
import '../styles/components.css'
import '../styles/utilities.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ComponentHarness />
  </React.StrictMode>,
)
