import { test, expect, type Page } from '@playwright/test'
import { mockAll, seedAuth } from '../fixtures/mock-api'
import { TEST_FAMILY, TEST_PERSON, TEST_PERSON_GRACE } from '../fixtures/test-data'

async function signIn(page: Page, person: typeof TEST_PERSON | typeof TEST_PERSON_GRACE) {
  await mockAll(page)
  await page.addInitScript(() => localStorage.removeItem('gc_lang'))
  await page.route('**/api/conference/me', r => r.fulfill({ json: person }))
  await seedAuth(page, person)
}

test.describe('Names', () => {
  test('a Grace attendee sees their English name on the QR page and the full-screen badge', async ({ page }) => {
    await signIn(page, TEST_PERSON_GRACE)
    await page.goto('/my-qr')
    await expect(page.getByText('Grace Liu', { exact: true })).toHaveAttribute('translate', 'no')
    await expect(page.getByText('劉恩典')).toHaveCount(0)

    await page.locator('button', { hasText: /顯示大碼/ }).click()
    const overlay = page.locator('.fixed.inset-0')
    await expect(overlay.getByText('Grace Liu', { exact: true })).toHaveAttribute('translate', 'no')
  })

  test('a Grace attendee sees the English name large on Today, the Chinese name under it', async ({ page }) => {
    await signIn(page, TEST_PERSON_GRACE)
    await page.goto('/')
    const name = page.getByText('Grace Liu', { exact: true }).first()
    await expect(name).toHaveClass(/text-5xl/)
    await expect(page.getByText('劉恩典', { exact: true })).toHaveAttribute('translate', 'no')
  })

  test('the English name stays first for a Grace attendee in Chinese mode', async ({ page }) => {
    await signIn(page, TEST_PERSON_GRACE)
    await page.goto('/my-qr')
    await page.getByRole('button', { name: 'ZH', exact: true }).click()
    await expect(page.getByText('Grace Liu', { exact: true })).toBeVisible()
    await expect(page.getByText('劉恩典')).toHaveCount(0)
  })

  test('a child in the children\'s program shows the English name first to a Chinese-mode parent', async ({ page }) => {
    await signIn(page, TEST_PERSON)
    await page.route('**/api/conference/my/family', r => r.fulfill({ json: {
      ...TEST_FAMILY,
      members: [
        ...TEST_FAMILY.members,
        { ...TEST_FAMILY.members[0], id: 77, firstName: 'Joy', lastName: 'Chen', chineseName: '陳喜樂', isMe: false, programCode: '3' },
      ],
    } }))
    await page.goto('/my-info')
    await expect(page.getByText('Joy Chen', { exact: true })).toHaveClass(/font-semibold/)
    await expect(page.getByText('陳喜樂', { exact: true })).toHaveClass(/text-xs/)
  })

  test('a Chinese-program attendee still sees their Chinese name, marked not to be translated', async ({ page }) => {
    await signIn(page, TEST_PERSON)
    await page.goto('/my-qr')
    await expect(page.getByText('陳偉', { exact: true })).toHaveAttribute('translate', 'no')
  })

  test('switching to English puts the English name first', async ({ page }) => {
    await signIn(page, TEST_PERSON)
    await page.goto('/my-qr')
    await page.getByRole('button', { name: 'EN', exact: true }).click()
    await expect(page.getByText('Wei Chen', { exact: true })).toBeVisible()
    await expect(page.getByText('陳偉', { exact: true })).toHaveCount(0)
  })
})
