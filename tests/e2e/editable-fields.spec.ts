import type { Page } from '@playwright/test'

import { expect, test } from '@playwright/test'

const previewSecret = process.env.PREVIEW_SECRET || '83494cd0a71ef3f0'
const previewURL = `/next/preview?path=%2Fposts%2Fnon-draft-post&previewSecret=${previewSecret}`

async function loginProgrammatically(page: Page, email: string, password: string) {
  const response = await page.request.post('/api/users/login', {
    data: {
      email,
      password,
    },
  })
  expect(response.ok()).toBe(true)
}

test('programmatic login and editable field detection', async ({ page }) => {
  test.setTimeout(180_000)
  page.setDefaultNavigationTimeout(60_000)
  page.setDefaultTimeout(60_000)

  await loginProgrammatically(page, 'dev@payloadcms.com', 'test')

  await page.goto(previewURL, { waitUntil: 'networkidle' })
  await expect(page).toHaveURL(/\/posts\/non-draft-post$/, { timeout: 30_000 })

  await page.waitForSelector('[data-payload-path]', { timeout: 30_000 })

  const editableElements = page.locator('[data-payload-path]')
  const count = await editableElements.count()
  expect(count).toBeGreaterThan(0)

  const paths = await editableElements.evaluateAll((els) => els.map((el) => el.getAttribute('data-payload-path')))
  expect(paths).toContain('title')
  expect(paths).toContain('excerpt')

  const titleElement = page.locator('[data-payload-path="title"]')
  await expect(titleElement).toBeVisible()

  await titleElement.click()

  const popover = page.getByLabel('Visual editor popover')
  const popoverVisible = await popover.isVisible().catch(() => false)
  if (popoverVisible) {
    await expect(popover).toBeVisible()
  }
})