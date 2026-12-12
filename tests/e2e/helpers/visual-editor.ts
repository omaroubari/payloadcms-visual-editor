import type { Locator, Page } from '@playwright/test'

import { expect } from '@playwright/test'

import { devUser } from './credentials'

export const toolbarSelector = '[data-agentation-toolbar][data-feedback-toolbar]'
export const editValuePlaceholder = 'Enter replacement content'

export async function login(page: Page) {
  // The page and its request context share the authentication cookie.
  const response = await page.request.post('/api/users/login', { data: devUser })
  await expect(response).toBeOK()
}

export async function enterHomePreview(page: Page) {
  const previewSecret = process.env.PREVIEW_SECRET || '83494cd0a71ef3f0'
  const search = new URLSearchParams({ path: '/home', previewSecret })

  await page.goto(`/next/preview?${search}`, { waitUntil: 'commit' })
  await expect(page).toHaveURL('/home')
  await expect(page.locator(toolbarSelector)).toBeVisible({ timeout: 15_000 })
}

export async function openToolbar(page: Page) {
  const toolbar = page.locator(toolbarSelector)
  await toolbar.getByTitle('Start feedback mode').click()
  await expect(toolbar.getByRole('button', { name: 'Save', exact: true })).toBeVisible()
}

export async function stageFieldEdit(page: Page, field: Locator, value: string) {
  const popup = page.locator('[data-annotation-popup]')
  await field.click()
  await popup.getByPlaceholder(editValuePlaceholder, { exact: true }).fill(value)
  await popup.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(popup).toHaveCount(0)
}
