import { test, expect } from '@playwright/test'
import { mockAll, seedAuth } from '../fixtures/mock-api'
import { TEST_PERSON, TEST_SESSIONS } from '../fixtures/test-data'

test.describe('Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await mockAll(page)
  })

  test('shows attendee badge card with name', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('陳偉')).toBeVisible()
    await expect(page.getByText('ATTENDEE · 大會學員')).toBeVisible()
  })

  test('shows "Show Full Badge" button', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: /顯示大碼/ })).toBeVisible()
  })

  test('full-screen badge overlay opens and closes', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /顯示大碼/ }).click()
    // Overlay is white with QR code and name
    await expect(page.locator('.fixed.inset-0').filter({ hasText: '陳偉' })).toBeVisible()
    // Close by clicking the X button
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.fixed.inset-0').filter({ hasText: '陳偉' })).toBeHidden()
  })

  test('shows meal status section', async ({ page }) => {
    // Mock to a conference day so the meals section renders
    await page.goto('/?mockDate=2026-08-01T10:00:00')
    await expect(page.getByText('今日餐食').or(page.getByText("Today's Meals"))).toBeVisible()
    // Meal slot emojis
    await expect(page.getByText('🌅')).toBeVisible()
    await expect(page.getByText('☀️')).toBeVisible()
    await expect(page.getByText('🌙')).toBeVisible()
  })

  test('shows today sessions section with "全部" link', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('button', { name: /全部/ })).toBeVisible()
  })

  test('"全部" link navigates to schedule page', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: /全部/ }).click()
    await page.waitForURL('/schedule')
  })

  test('check-in card covers whole conference days only', async ({ page }) => {
    const card = page.getByRole('button', { name: /我到了/ })
    // Test sessions run 08-01 09:00 to 08-02 21:00
    for (const shown of ['2026-08-01T07:00:00', '2026-08-02T23:00:00']) {
      await page.goto(`/?mockDate=${shown}`)
      await expect(card).toBeVisible()
    }
    for (const hidden of ['2026-07-31T23:00:00', '2026-08-03T01:00:00']) {
      await page.goto(`/?mockDate=${hidden}`)
      await expect(page.getByRole('button', { name: /顯示大碼/ })).toBeVisible()
      await expect(card).toBeHidden()
    }
  })

  test('check-in card is hidden once the server says they are checked in', async ({ page }) => {
    await page.route('**/api/conference/me', route => route.fulfill({ json: { ...TEST_PERSON, checkedIn: true } }))
    const answered = page.waitForResponse('**/api/conference/me')
    await page.goto('/?mockDate=2026-08-01T10:00:00')
    await answered
    await expect(page.getByText('今日餐食')).toBeVisible()
    await expect(page.getByRole('button', { name: /我到了/ })).toBeHidden()
  })

  test('tapping a session name opens its detail sheet', async ({ page }) => {
    await page.route('**/api/schedule', route => route.fulfill({
      json: TEST_SESSIONS.map(x => x.id === 3 ? { ...x, signedUp: true } : x),
    }))
    await page.goto('/?mockDate=2026-08-01T08:00:00')
    // Both the Next Up card and the today list show the name
    const names = page.getByRole('button', { name: '聖經工作坊 A' })
    await expect(names).toHaveCount(2)
    for (const name of await names.all()) {
      await name.click()
      await expect(page.getByText('深入研讀聖經')).toBeVisible()
      await page.getByRole('button', { name: 'Close' }).click()
      await expect(page.getByText('深入研讀聖經')).toBeHidden()
    }
  })
})
