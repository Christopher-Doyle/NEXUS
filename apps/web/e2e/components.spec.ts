import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Shared components exercised in isolation in a real browser. The harness page
// is served by the Vite dev server only (src/testing/ComponentHarness.tsx).
async function open(page: Page, fixture: string) {
  await page.goto(`/harness/components.html#${fixture}`)
  await expect(page.getByRole('heading', { name: 'Component harness' })).toBeAttached()
}

async function expectNoAxeFindings(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(results.violations.map((item) => item.id)).toEqual([])
}

test.describe('model carousel', () => {
  test('arrow keys, Home and End move between cards and announce the position', async ({
    page,
  }) => {
    await open(page, 'carousel')
    const region = page.getByRole('region', { name: 'Choose your model' })
    const first = region.getByRole('button', { name: /^Deterministic demo planner/ })
    await first.focus()
    await page.keyboard.press('ArrowRight')
    await expect(region.getByRole('button', { name: /^gemma3/ })).toBeFocused()
    await expect(region.locator('[aria-live="polite"]')).toHaveText('gemma3, 2 of 5')
    await page.keyboard.press('End')
    await expect(region.getByRole('button', { name: /^mistral/ })).toBeFocused()
    await expect(region.locator('[aria-live="polite"]')).toHaveText('mistral, 5 of 5')
    await page.keyboard.press('ArrowRight')
    await expect(region.getByRole('button', { name: /^mistral/ })).toBeFocused()
    await page.keyboard.press('Home')
    await expect(first).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(first).toBeFocused()
  })

  test('selecting a card presses only that card', async ({ page }) => {
    await open(page, 'carousel')
    const region = page.getByRole('region', { name: 'Choose your model' })
    await expect(
      region.getByRole('button', { name: /^Deterministic demo planner/ }),
    ).toHaveAttribute('aria-pressed', 'true')
    await region.getByRole('button', { name: /^llama3.2/ }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('status', { name: 'Selected card' })).toHaveText('card-2')
    await expect(region.getByRole('button', { name: /^llama3.2/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(
      region.getByRole('button', { name: /^Deterministic demo planner/ }),
    ).toHaveAttribute('aria-pressed', 'false')
    await expect(region.locator('[aria-pressed="true"]')).toHaveCount(1)
  })

  test('previous and next buttons scroll the view and stop at the ends', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await open(page, 'carousel')
    const previous = page.getByRole('button', { name: 'Previous card' })
    const next = page.getByRole('button', { name: 'Next card' })
    await expect(previous).toBeDisabled()
    for (let index = 0; index < 4; index++) await next.click()
    await expect(next).toBeDisabled()
    await expect(previous).toBeEnabled()
    const scrolled = await page
      .locator('.carousel__viewport')
      .evaluate((element) => element.scrollLeft)
    expect(scrolled).toBeGreaterThan(0)
    await expectNoAxeFindings(page)
  })
})

test('tabs follow the WAI-ARIA keyboard pattern', async ({ page }) => {
  await open(page, 'tabs')
  const timeline = page.getByRole('tab', { name: /Timeline/ })
  const receipts = page.getByRole('tab', { name: /Receipts/ })
  const journal = page.getByRole('tab', { name: /Journal/ })
  await expect(timeline).toHaveAttribute('aria-selected', 'true')
  await expect(receipts).toHaveAttribute('tabindex', '-1')
  await timeline.focus()
  await page.keyboard.press('ArrowRight')
  await expect(receipts).toBeFocused()
  await expect(receipts).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toHaveText('Receipts panel')
  await page.keyboard.press('End')
  await expect(journal).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(timeline).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(journal).toBeFocused()
  await page.keyboard.press('Home')
  await expect(timeline).toHaveAttribute('aria-selected', 'true')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('tabpanel')).toBeFocused()
  await expect(page.getByRole('tabpanel')).toHaveText('Timeline panel')
  await expectNoAxeFindings(page)
})

test('accordion sections fold independently', async ({ page }) => {
  await open(page, 'accordion')
  const planning = page.getByRole('button', { name: /Planning/ })
  const retention = page.getByRole('button', { name: /Retention/ })
  await expect(planning).toHaveAttribute('aria-expanded', 'true')
  await expect(retention).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Retention content')).toBeHidden()
  await retention.focus()
  await page.keyboard.press('Enter')
  await expect(retention).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('Retention content')).toBeVisible()
  await expect(page.getByText('Planning content')).toBeVisible()
  await planning.click()
  await expect(planning).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByText('Planning content')).toBeHidden()
  await expect(page.getByRole('heading', { level: 2, name: /Planning/ })).toBeVisible()
  await expectNoAxeFindings(page)
})

test('data table sorts by column and exposes aria-sort', async ({ page }) => {
  await open(page, 'datatable')
  const goals = page.locator('tbody tr:not(.data-table__detail) td:nth-child(2)')
  await expect(goals).toHaveText([
    'Summarise step 10 notes',
    'Archive step 9 notes',
    'Compare step 2 notes',
  ])
  const objective = page.getByRole('columnheader', { name: /Objective/ })
  const steps = page.getByRole('columnheader', { name: /Steps/ })
  await objective.getByRole('button').click()
  await expect(objective).toHaveAttribute('aria-sort', 'ascending')
  await expect(goals).toHaveText([
    'Archive step 9 notes',
    'Compare step 2 notes',
    'Summarise step 10 notes',
  ])
  await objective.getByRole('button').click()
  await expect(objective).toHaveAttribute('aria-sort', 'descending')
  await expect(goals.first()).toHaveText('Summarise step 10 notes')
  await steps.getByRole('button').click()
  await expect(steps).toHaveAttribute('aria-sort', 'ascending')
  await expect(objective).not.toHaveAttribute('aria-sort', /.+/)
  await expect(page.locator('tbody tr:not(.data-table__detail) td:nth-child(3)')).toHaveText([
    '1',
    '3',
    '12',
  ])
  const toggle = page.getByRole('button', { name: 'Details for Archive step 9 notes' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText('Detail for Archive step 9 notes')).toBeVisible()
  await expectNoAxeFindings(page)
})

test('confirm dialog focuses the safe choice, closes on Escape and restores focus', async ({
  page,
}) => {
  await open(page, 'dialog')
  const opener = page.getByRole('button', { name: 'Delete task' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Delete this task permanently?' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Keep it' })).toBeFocused()
  await expectNoAxeFindings(page)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page.locator('output')).toHaveText('cancelled')
  await expect(opener).toBeFocused()
  await opener.click()
  await dialog.getByRole('button', { name: 'Delete task' }).click()
  await expect(page.locator('output')).toHaveText('confirmed')
})
