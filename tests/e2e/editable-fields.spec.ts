import type { Page } from '@playwright/test'

import { expect, test } from '@playwright/test'

import { devUser } from './helpers/credentials'

const previewSecret = process.env.PREVIEW_SECRET || '83494cd0a71ef3f0'
const previewURL = `/next/preview?path=%2Fhome&previewSecret=${previewSecret}`

async function enterPreview(page: Page, url: string, path: RegExp) {
  const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')

  for (let attempt = 0; attempt < 2; attempt += 1) {
    await page.goto(url, {
      waitUntil: 'commit',
    })
    await expect(page).toHaveURL(path, { timeout: 30_000 })

    try {
      await expect(visualEditorReady).toHaveCount(1, { timeout: 15_000 })
      return
    } catch {
      // Retry the preview endpoint; draft-mode cookies can be slow to settle in dev.
    }
  }

  await expect(visualEditorReady).toHaveCount(1, { timeout: 30_000 })
}

async function loginViaAdmin(page: Page) {
  await page.goto('/admin')

  if (await page.url().includes('/admin/login')) {
    const emailField = page.locator('#field-email')
    await expect(emailField).toBeVisible({ timeout: 120_000 })
    await page.fill('#field-email', devUser.email)
    await page.fill('#field-password', devUser.password)
    await page.getByRole('button', { name: 'Login' }).click()
  }

  await expect(page).toHaveTitle(/Dashboard/, { timeout: 60_000 })
}

test.describe('Editable field identification', () => {
  test('programmatically login, enter preview, detect editable fields, and open popover', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const titleTargets = page.locator('[data-payload-path="title"]')
    await expect(titleTargets).toHaveCount(3)

    const title = titleTargets.first()
    await expect(title).toBeVisible()

    await title.click()

    const popover = page.getByLabel('Visual editor popover')
    await expect(popover).toBeVisible()
  })

  test('verifies data-payload-path elements exist in the DOM', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const editableFields = page.locator('[data-payload-path]')
    const count = await editableFields.count()
    expect(count).toBeGreaterThan(0)

    const nestedField = page.locator('[data-payload-path="hero.subheading"]')
    await expect(nestedField).toHaveCount(1)
  })

  test('clicking CMS text element shows inline editor popover', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const subheading = page.locator('[data-payload-path="hero.subheading"]')
    await expect(subheading).toHaveCount(1)
    await expect(subheading).toBeVisible()

    await subheading.click()

    const popover = page.getByLabel('Visual editor popover')
    await expect(popover).toBeVisible()
  })

  test('not logged in → no editable fields, no toolbar', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await page.goto('/home', { waitUntil: 'networkidle' })

    const editableFields = page.locator('[data-payload-path]')
    await expect(editableFields).toHaveCount(0)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(0)
  })

  test('logged in but not in preview → no editable fields, no toolbar', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginProgrammatically(page)

    await page.goto('/home', { waitUntil: 'networkidle' })

    const editableFields = page.locator('[data-payload-path]')
    await expect(editableFields).toHaveCount(0)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(0)
  })
})