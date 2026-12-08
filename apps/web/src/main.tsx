import React from 'react'
import ReactDOM from 'react-dom/client'
import { AppShell } from './app/AppShell'
import { Providers } from './app/providers'
import { applyTheme, storedTheme } from './features/settings/theme'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/utilities.css'
import './styles/theme-light.css'

applyTheme(storedTheme(), false)

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Providers>
      <AppShell />
    </Providers>
  </React.StrictMode>,
)
