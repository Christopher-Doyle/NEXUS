import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { join } from 'node:path'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
const DEFAULT_GOAL = 'Read the sample project notes and generate a structured report.'

/**
 * Documentation screenshot, written only when NEXUS_CAPTURE_SCREENSHOTS=1.
 * Full-page captures start from the top so sticky bars sit where a reader
 * would see them; `fullPage: false` keeps a bottom-pinned bar in frame.
 */
async function capture(page: Page, filename: string, fullPage = true) {
  if (process.env.NEXUS_CAPTURE_SCREENSHOTS === '1') {
    if (fullPage) await page.evaluate(() => window.scrollTo(0, 0))
    await page.screenshot({
      path: join(process.cwd(), '..', '..', 'docs', 'screenshots', filename),
      fullPage,
    })
  }
}

async function axeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  return results.violations.map((item) => ({
    id: item.id,
    nodes: item.nodes.map((node) => ({ target: node.target, html: node.html })),
  }))
}

/** Walks the five-step wizard from the current page state and creates the task. */
async function createTask(
  page: Page,
  options: { goal?: string; network?: boolean; open?: boolean; shots?: boolean } = {},
) {
  if (options.open !== false) await page.goto('/tasks/new')
  const next = page.getByRole('button', { name: 'Next', exact: true })
  if (options.goal) await page.getByLabel('Goal').fill(options.goal)
  if (options.shots) await capture(page, 'wizard-objective.png')
  await next.click()
  await expect(page.getByRole('heading', { name: /Where should NEXUS read from/ })).toBeVisible()
  await next.click()
  await expect(page.getByRole('heading', { name: /What may the agent do/ })).toBeVisible()
  if (options.network) await page.getByLabel('Fetch public HTTPS text').check()
  if (options.shots) await capture(page, 'wizard-capabilities.png')
  await next.click()
  await expect(page.getByRole('heading', { name: /How should the plan be drafted/ })).toBeVisible()
  if (options.shots) await capture(page, 'wizard-model.png')
  await next.click()
  await expect(page.getByRole('heading', { name: /Review and create/ })).toBeVisible()
  await page.getByRole('button', { name: 'Create task' }).click()
  await expect(page.getByRole('heading', { name: 'Plan review', exact: true })).toBeVisible()
}

async function approveDemo(page: Page, goal?: string) {
  await createTask(page, { goal })
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await page.getByRole('button', { name: 'Start execution' }).click()
  await expect(page.getByRole('heading', { name: 'Approval required' })).toBeVisible()
  await page.getByRole('button', { name: 'Approve write' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('completed')
}

test('approved demo completes with a report and persisted history', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('main').getByRole('link', { name: 'New task' }).click()
  await createTask(page, { open: false, shots: true })
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await expect(page.getByRole('heading', { name: 'Plan review', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start execution' })).toBeVisible()
  // A taller window shows the whole three-step plan with the start bar pinned below it.
  await page.setViewportSize({ width: 1280, height: 1040 })
  await capture(page, 'plan-review.png', false)
  await page.setViewportSize({ width: 1280, height: 720 })
  expect(await axeViolations(page)).toEqual([])
  await page.getByRole('button', { name: 'Start execution' }).click()
  await expect(page.getByRole('heading', { name: 'Approval required' })).toBeVisible()
  await capture(page, 'cockpit-approval.png')
  expect(await axeViolations(page)).toEqual([])
  await page.getByRole('button', { name: 'Approve write' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('completed')
  await capture(page, 'cockpit-completed.png')
  await page.getByRole('tab', { name: /Receipts/ }).click()
  await expect(page.getByRole('heading', { name: 'Tool receipts' })).toBeVisible()
  const receipt = page.getByRole('button', {
    name: 'Details for Step 1: read_file v1 · attempt 1 · completed',
  })
  await expect(receipt).toBeVisible()
  await receipt.click()
  await expect(receipt).toHaveAttribute('aria-expanded', 'true')
  await capture(page, 'cockpit-receipts.png')
  expect(await axeViolations(page)).toEqual([])
  await page.getByRole('tab', { name: /Artifacts/ }).click()
  const reportLink = page.getByRole('link', { name: 'project-report.md' })
  await expect(reportLink).toBeVisible()
  const reportUrl = await reportLink.getAttribute('href')
  expect(reportUrl).toBeTruthy()
  const report = await page.request.get(new URL(reportUrl!, page.url()).toString())
  expect(report.ok()).toBeTruthy()
  expect(await report.text()).toContain('## Citations')
  const cockpitA11y = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(cockpitA11y.violations.map((item) => item.id)).toEqual([])
  await page.goto('/')
  await expect(
    page.getByRole('main').getByRole('link', { name: DEFAULT_GOAL }).first(),
  ).toBeVisible()
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'History' })
    .click()
  await expect(page.getByRole('link', { name: DEFAULT_GOAL })).toBeVisible()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: `Export history for ${DEFAULT_GOAL}` }).click(),
  ])
  const exported = JSON.parse(
    await (await import('node:fs/promises')).readFile(await download.path(), 'utf-8'),
  )
  expect(exported.format).toBe('nexus-task-history-v1')
  expect(exported.task.state).toBe('completed')
  expect(exported.journal.length).toBeGreaterThan(0)
  expect(
    exported.executions.some((item: { tool_name: string }) => item.tool_name === 'write_report'),
  ).toBeTruthy()
  expect(
    exported.artifacts.some((item: { filename: string }) => item.filename === 'project-report.md'),
  ).toBeTruthy()
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Artifacts' })
    .click()
  await page.getByRole('button', { name: 'Preview project-report.md' }).click()
  await expect(
    page.getByRole('heading', { name: 'Report preview: project-report.md' }),
  ).toBeVisible()
  await expect(page.locator('.artifact-preview')).toContainText('## Citations')
  await expect(page.getByRole('link', { name: 'Download report' })).toHaveAttribute(
    'href',
    reportUrl!,
  )
  await capture(page, 'artifacts-preview.png')
  expect(await axeViolations(page)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Preview project-report.md' })).toBeFocused()
})

test('rejected report write produces no artifact', async ({ page }) => {
  await createTask(page, { goal: 'Reject the sample project report safely.' })
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await page.getByRole('button', { name: 'Start execution' }).click()
  await expect(page.getByRole('heading', { name: 'Approval required' })).toBeVisible()
  await page.getByRole('button', { name: 'Reject' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('failed')
  await page.getByRole('tab', { name: /Artifacts/ }).click()
  await expect(page.getByText('No report has been written yet.')).toBeVisible()
})

test('verified reports can be compared inside the artifact library', async ({ page }) => {
  for (const goal of [
    'Compare report alpha from sample notes.',
    'Compare report beta from sample notes.',
  ])
    await approveDemo(page, goal)
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Artifacts' })
    .click()
  await page
    .getByLabel('Before')
    .selectOption({ label: 'project-report.md — Compare report alpha from sample notes.' })
  await page
    .getByLabel('After')
    .selectOption({ label: 'project-report.md — Compare report beta from sample notes.' })
  await expect(page.getByRole('list', { name: 'Report differences' })).toBeVisible()
  await expect(page.locator('.diff-removed')).toContainText([
    'Compare report alpha from sample notes.',
  ])
  await expect(page.locator('.diff-added')).toContainText([
    'Compare report beta from sample notes.',
  ])
  await page.getByLabel('Before').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('After')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('list', { name: 'Report differences' })).toBeFocused()
  const comparisonA11y = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  expect(comparisonA11y.violations.map((item) => item.id)).toEqual([])
  await capture(page, 'report-comparison.png')
})

test('mobile settings remain usable and persist a deadline', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Open menu' })
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  await menu.click()
  await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Settings' })
    .click()
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(page.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  const deadline = page.getByLabel('Task dispatch deadline, seconds')
  await deadline.fill('1200')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByRole('status')).toHaveText('Settings saved locally.')
  await page.reload()
  await expect(deadline).toHaveValue('1200')
  await page.getByLabel('Planning style').selectOption('detailed')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByRole('status')).toHaveText('Settings saved locally.')
  await page.reload()
  await expect(page.getByLabel('Planning style')).toHaveValue('detailed')
  await page.getByLabel('Completed task retention').selectOption('30')
  await page.getByRole('button', { name: 'Save settings' }).click()
  const retention = page.getByRole('dialog', { name: 'Delete old tasks automatically?' })
  await expect(retention).toBeVisible()
  await expect(retention.getByRole('button', { name: 'Keep everything' })).toBeFocused()
  await retention.getByRole('button', { name: 'Turn on automatic deletion' }).click()
  await expect(page.getByRole('status')).toHaveText('Settings saved locally.')
  await page.reload()
  await expect(page.getByLabel('Completed task retention')).toHaveValue('30')
  await page.getByLabel('Planning style').selectOption('concise')
  await page.getByRole('button', { name: 'Save settings' }).click()
  await expect(page.getByRole('status')).toHaveText('Settings saved locally.')
  await page.getByLabel('Appearance').selectOption('light')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  expect(await axeViolations(page)).toEqual([])
  await capture(page, 'mobile-settings-light.png')
  await page.reload()
  await expect(page.getByLabel('Appearance')).toHaveValue('light')
  await page.getByLabel('Appearance').selectOption('dark')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()
})

test('task wizard is operable in keyboard focus order', async ({ page }) => {
  await page.goto('/tasks/new')
  await page.getByLabel('Goal').focus()
  await page.keyboard.press('Tab')
  const advanced = page.getByRole('button', { name: /Advanced/ })
  await expect(advanced).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(advanced).toHaveAttribute('aria-expanded', 'true')
  for (const label of ['Constraints', 'Success criteria']) {
    await page.keyboard.press('Tab')
    await expect(page.getByLabel(label, { exact: false })).toBeFocused()
  }
  const next = page.getByRole('button', { name: 'Next', exact: true })
  await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  const sources = page.getByRole('heading', { name: /Where should NEXUS read from/ })
  await expect(sources).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('radio', { name: /Synthetic demo notes/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Supporting files')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Approved workspace folder')).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('radio', { name: /Synthetic demo notes/ })).toBeChecked()
  for (
    let presses = 0;
    presses < 4 && !(await next.evaluate((n) => n === document.activeElement));
    presses++
  )
    await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: /What may the agent do/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Search selected files')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Fetch public HTTPS text')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.getByLabel('Fetch public HTTPS text')).toBeChecked()
  await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: /How should the plan be drafted/ })).toBeFocused()
  for (
    let presses = 0;
    presses < 12 && !(await next.evaluate((n) => n === document.activeElement));
    presses++
  )
    await page.keyboard.press('Tab')
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: /Review and create/ })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Create task' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Plan review', exact: true })).toBeVisible()
})

test('wizard validates each step and keeps answers when going back', async ({ page }) => {
  await page.goto('/tasks/new')
  await page.getByLabel('Goal').fill('short')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('at least 8 characters')
  await expect(page.getByRole('heading', { name: /What should this task achieve/ })).toBeVisible()
  await page.getByLabel('Goal').fill('Summarise the sample notes for a weekly update.')
  await page.getByRole('button', { name: /Advanced/ }).click()
  await page
    .getByLabel('Constraints')
    .fill('Use only the supplied sample notes\nKeep it under one page')
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('radio', { name: /Approved folder/ }).check()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('folder')
  await page.getByRole('radio', { name: /Synthetic demo notes/ }).check()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(page.getByLabel('Goal')).toHaveValue(
    'Summarise the sample notes for a weekly update.',
  )
  const stepper = page.getByRole('navigation', { name: 'Task setup progress' })
  await expect(stepper.getByRole('button', { name: /Capabilities/ })).toBeVisible()
  await stepper.getByRole('button', { name: /Capabilities/ }).click()
  await expect(page.getByRole('heading', { name: /What may the agent do/ })).toBeVisible()
  await expect(page.getByLabel('Read selected files')).toBeDisabled()
  await expect(page.getByLabel('Read selected files')).toBeChecked()
  await expect(page.getByLabel('Write a Markdown report')).toBeChecked()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  const review = page.locator('.review-list')
  await expect(review).toContainText('Summarise the sample notes for a weekly update.')
  await expect(review).toContainText('Keep it under one page')
  await expect(review).toContainText('Deterministic demo planner')
  expect(await axeViolations(page)).toEqual([])
})

test('model picker explains a missing Ollama and keeps the demo planner usable', async ({
  page,
}) => {
  test.skip(Boolean(process.env.NEXUS_E2E_OLLAMA_MODEL), 'Ollama is running for this run')
  await page.goto('/settings')
  const picker = page.getByRole('region', { name: 'Choose your model' })
  await expect(page.getByText('Ollama is not running')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Check again' })).toBeVisible()
  const demo = picker.getByRole('button', { name: /Deterministic demo planner/ })
  await expect(demo).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'In use' })).toBeDisabled()
  await capture(page, 'model-picker.png')
  expect(await axeViolations(page)).toEqual([])
  await page.getByRole('button', { name: 'Check again' }).click()
  await expect(page.getByText('Ollama is not running')).toBeVisible()
  await expect(page.getByRole('link', { name: /^Model .*open model settings$/ })).toBeVisible()
})

test('HTTPS fetch needs a task grant, valid URL and separate approval', async ({ page }) => {
  await createTask(page, { network: true })
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await page.getByRole('button', { name: 'Add HTTPS fetch' }).click()
  const url = page.getByLabel('Public HTTPS URL')
  await url.fill('http://example.com/notes')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.getByRole('alert')).toContainText('Invalid arguments')
  await url.fill('https://example.com/notes')
  await page.getByRole('button', { name: 'Save plan' }).click()
  await expect(page.getByRole('status')).toHaveText(
    'Plan saved. Any earlier approvals require renewal.',
  )
  await page.getByRole('button', { name: 'Start execution' }).click()
  await expect(page.getByRole('heading', { name: 'Approval required' })).toBeVisible()
  await expect(page.getByText('Fetch HTTPS text from https://example.com/notes')).toBeVisible()
  await page.getByRole('button', { name: 'Reject' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('failed')
})

test('installed local Ollama model runs a reviewed plan', async ({ page }) => {
  test.skip(!process.env.NEXUS_E2E_OLLAMA_MODEL, 'Opt in with an already installed local model')
  test.setTimeout(180_000)
  await createTask(page)
  await page.getByLabel('Planning mode').selectOption('ollama')
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await expect(page.getByRole('status')).toHaveText('Plan generated.', { timeout: 170_000 })
  await expect(page.getByRole('button', { name: 'Start execution' })).toBeEnabled()
  expect(await page.locator('.step-card').count()).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Start execution' }).click()
  const approval = page.getByRole('heading', { name: 'Approval required' })
  await expect(
    approval.or(page.locator('.cockpit-head .chip').filter({ hasText: 'completed' })),
  ).toBeVisible({ timeout: 60_000 })
  if (await approval.isVisible()) await page.getByRole('button', { name: 'Approve write' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('completed', { timeout: 60_000 })
})

const SCREENS = ['/', '/tasks/new', '/history', '/artifacts', '/settings']

for (const theme of ['dark', 'light'])
  for (const path of SCREENS) {
    test(`${theme} screen ${path} has no automated WCAG 2.2 A or AA findings`, async ({ page }) => {
      await page.addInitScript((value) => window.localStorage.setItem('nexus-theme', value), theme)
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      if (path === '/settings')
        await expect(page.getByRole('button', { name: 'Save settings' })).toBeVisible()
      if (path === '/history' || path === '/artifacts')
        await expect(page.locator('.skeleton-rows')).toHaveCount(0)
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
      expect(
        results.violations.map((item) => ({
          id: item.id,
          nodes: item.nodes.map((node) => node.target),
        })),
      ).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy()
    })
  }

test('light theme plan review and cockpit have no automated WCAG findings', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('nexus-theme', 'light'))
  await createTask(page, { goal: 'Check the light theme on every task screen.' })
  await page.getByRole('button', { name: 'Generate plan' }).click()
  await expect(page.getByRole('button', { name: 'Start execution' })).toBeEnabled()
  expect(await axeViolations(page)).toEqual([])
  await page.getByRole('button', { name: 'Start execution' }).click()
  await expect(page.getByRole('heading', { name: 'Approval required' })).toBeVisible()
  expect(await axeViolations(page)).toEqual([])
  await capture(page, 'light-cockpit-approval.png')
  await page.getByRole('button', { name: 'Approve write' }).click()
  await expect(page.locator('.cockpit-head .chip')).toHaveText('completed')
  for (const tab of ['Timeline', 'Receipts', 'Journal', 'Artifacts']) {
    await page.getByRole('tab', { name: new RegExp(tab) }).click()
    expect(await axeViolations(page)).toEqual([])
  }
})

test('mobile task screens fit a 390px viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of SCREENS) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBeTruthy()
  }
  await page.goto('/')
  await capture(page, 'mobile-overview.png')
})

test('documentation screenshots of the populated screens', async ({ page }) => {
  test.skip(process.env.NEXUS_CAPTURE_SCREENSHOTS !== '1', 'Only when capturing screenshots')
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Recent tasks' })).toBeVisible()
  await expect(page.locator('.skeleton')).toHaveCount(0)
  await capture(page, 'overview.png')
  await page.goto('/history')
  await expect(page.locator('.skeleton-rows')).toHaveCount(0)
  await capture(page, 'history.png')
  await page.goto('/settings')
  await expect(page.getByRole('button', { name: 'Save settings' })).toBeVisible()
  await capture(page, 'settings.png')
  await page.evaluate(() => window.localStorage.setItem('nexus-theme', 'light'))
  await page.goto('/')
  await expect(page.locator('.skeleton')).toHaveCount(0)
  await capture(page, 'light-overview.png')
  await page.evaluate(() => window.localStorage.setItem('nexus-theme', 'dark'))
})
