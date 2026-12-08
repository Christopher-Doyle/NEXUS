import { defineConfig } from '@playwright/test'

// Every tool action runs in a freshly spawned, killable Python child. On hosts
// where interpreter start-up is slow (for example antivirus scanning of
// site-packages on Windows), worker-driven state changes take longer. Set
// NEXUS_E2E_TIMEOUT_SCALE (1 to 5) to extend waits there; assertions do not change.
const scale = Math.min(5, Math.max(1, Number(process.env.NEXUS_E2E_TIMEOUT_SCALE) || 1))

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000 * scale,
  expect: { timeout: 15_000 * scale },
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    browserName: 'chromium',
    channel: process.env.NEXUS_BROWSER_CHANNEL || 'chrome',
    headless: true,
    trace: 'retain-on-failure',
  },
})
