import { expect, test } from '@playwright/test'

import {
  editValuePlaceholder,
  enterHomePreview,
  login,
  openToolbar,
  toolbarSelector,
} from './helpers/visual-editor'

test.describe('Editable field identification', () => {
  test('identifies editable hero fields in authenticated preview', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)

    await expect(page.locator('[data-payload-path="hero.heading"]')).toBeVisible()
    await expect(page.locator('[data-payload-path="hero.subheading"]')).toBeVisible()
  })

  test('clicking a CMS field opens the edit popup', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.locator('[data-payload-path="hero.subheading"]').click()
    await expect(page.getByPlaceholder(editValuePlaceholder, { exact: true })).toBeVisible()
  })

  test('clicking non-editable content leaves the edit popup closed', async ({ page }) => {
    await login(page)
    await enterHomePreview(page)
    await openToolbar(page)

    await page.getByText('Add hero media in Payload', { exact: true }).click()
    await expect(page.locator('[data-annotation-popup]')).toHaveCount(0)
  })

  test('logged out → no editable fields or toolbar', async ({ page }) => {
    await page.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-payload-path]')).toHaveCount(0)
    await expect(page.locator(toolbarSelector)).toHaveCount(0)
  })

  test('logged in outside preview → no editable fields or toolbar', async ({ page }) => {
    await login(page)

    await page.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('[data-payload-path]')).toHaveCount(0)
    await expect(page.locator(toolbarSelector)).toHaveCount(0)
  })
})
