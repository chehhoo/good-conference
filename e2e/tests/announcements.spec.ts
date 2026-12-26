import { test, expect } from '@playwright/test'
import { mockAll, seedAuth } from '../fixtures/mock-api'

const LONG_LINK = `https://example.com/${'a'.repeat(120)}`
const NOTICE = {
  id: 1,
  message: `午餐改到 12:30\n地點：Adventure Hall\n\n${LONG_LINK}`,
  messageEng: 'Lunch moves to 12:30\nRoom: Adventure Hall',
  createdAt: '2026-12-27T09:00:00',
}

for (const [name, width] of [['phone', 360], ['desktop', 1280]] as const) {
  test(`a notice keeps its line breaks and stays inside the panel (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await mockAll(page)
    await page.route('**/api/conference/announcements', (r) => r.fulfill({ json: [NOTICE] }))
    await seedAuth(page)
    await page.goto('/')
    await page.getByRole('button', { name: '公告 Announcements' }).click()

    for (const start of ['午餐改到', 'Lunch moves to']) {
      const text = page.locator('p:visible', { hasText: start })
      await expect(text).toBeVisible()
      // innerText gives what is drawn: a collapsed line break comes back as a space
      expect(await text.innerText()).toContain('12:30\n')
      expect(await text.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
    }
  })
}
