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
    const emailField = page.locator('input[name="email"]')
    await expect(emailField).toBeVisible({ timeout: 120_000 })
    await page.fill('input[name="email"]', devUser.email)
    await page.fill('input[name="password"]', devUser.password)
    await page.getByRole('button', { name: 'Login' }).click()
  }

  await expect(page).toHaveTitle(/Dashboard/, { timeout: 60_000 })
}

test.describe('Multi-field edits in one save', () => {
  test('edits multiple fields and saves once via toolbar', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    const subheading = page.locator('[data-payload-path="hero.subheading"]')

    await expect(title).toBeVisible()
    await expect(subheading).toBeVisible()

    const originalTitle = (await title.textContent()) ?? ''
    const originalSubheading = (await subheading.textContent()) ?? ''

    const nextTitle = `Multi-Field Title ${Date.now()}`
    const nextSubheading = `Multi-Field Subheading ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextTitle)

    await expect(title).toHaveText(nextTitle)
    await expect(subheading).toHaveText(originalSubheading)

    await subheading.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextSubheading)

    await expect(title).toHaveText(nextTitle)
    await expect(subheading).toHaveText(nextSubheading)

    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Draft saved')).toBeVisible()

    await enterPreview(page, previewURL, /\/home$/)
    await expect(visualEditorReady).toHaveCount(1)

    const titleAfterSave = page.locator('[data-payload-path="title"]').first()
    const subheadingAfterSave = page.locator('[data-payload-path="hero.subheading"]')

    await expect(titleAfterSave).toHaveText(nextTitle)
    await expect(subheadingAfterSave).toHaveText(nextSubheading)
  })

  test('verifies draft has both updated fields via API', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    const subheading = page.locator('[data-payload-path="hero.subheading"]')

    const nextTitle = `API Draft Title ${Date.now()}`
    const nextSubheading = `API Draft Subheading ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextTitle)

    await subheading.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextSubheading)

    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Draft saved')).toBeVisible()

    const draftResponse = await page.request.get('http://localhost:3000/api/pages/home', {
      params: { draft: 'true' },
    })
    expect(draftResponse.ok()).toBeTruthy()
    const draftData = await draftResponse.json()
    expect(draftData.doc.title).toBe(nextTitle)
    expect(draftData.doc.hero.subheading).toBe(nextSubheading)
  })

  test('verifies published version unchanged after save', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    const subheading = page.locator('[data-payload-path="hero.subheading"]')

    const nextTitle = `Published Check Title ${Date.now()}`
    const nextSubheading = `Published Check Subheading ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextTitle)

    await subheading.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nextSubheading)

    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Draft saved')).toBeVisible()

    const publishedResponse = await page.request.get('http://localhost:3000/api/pages/home')
    expect(publishedResponse.ok()).toBeTruthy()
    const publishedData = await publishedResponse.json()
    expect(publishedData.doc.title).not.toBe(nextTitle)
    expect(publishedData.doc.hero.subheading).not.toBe(nextSubheading)
  })
})

test.describe('Publish flow with draft verification', () => {
  test('publishes document and verifies published version has changes', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    await expect(title).toBeVisible()

    const originalTitle = (await title.textContent()) ?? ''
    const publishTitle = `Publish Test Title ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(publishTitle)

    await expect(title).toHaveText(publishTitle)

    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled()
    await page.getByRole('button', { name: 'Publish' }).click()

    await expect(page.getByText('Published')).toBeVisible({ timeout: 30_000 })

    await page.waitForURL(/\/home$/, { timeout: 30_000 })

    const publishedResponse = await page.request.get('http://localhost:3000/api/pages/home')
    expect(publishedResponse.ok()).toBeTruthy()
    const publishedData = await publishedResponse.json()
    expect(publishedData.doc.title).toBe(publishTitle)
    expect(publishedData.doc._status).toBe('published')
  })

  test('publishes document and verifies draft version converges', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    await expect(title).toBeVisible()

    const convergeTitle = `Converge Test Title ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(convergeTitle)

    await expect(title).toHaveText(convergeTitle)

    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled()
    await page.getByRole('button', { name: 'Publish' }).click()

    await expect(page.getByText('Published')).toBeVisible({ timeout: 30_000 })

    await page.waitForURL(/\/home$/, { timeout: 30_000 })

    const draftResponse = await page.request.get('http://localhost:3000/api/pages/home', {
      params: { draft: 'true' },
    })
    expect(draftResponse.ok()).toBeTruthy()
    const draftData = await draftResponse.json()
    expect(draftData.doc.title).toBe(convergeTitle)

    const publishedResponse = await page.request.get('http://localhost:3000/api/pages/home')
    expect(publishedResponse.ok()).toBeTruthy()
    const publishedData = await publishedResponse.json()
    expect(publishedData.doc.title).toBe(convergeTitle)
    expect(publishedData.doc._status).toBe('published')
  })

  test('non-preview page reflects published content', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    await expect(title).toBeVisible()

    const nonPreviewTitle = `Non-Preview Title ${Date.now()}`

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill(nonPreviewTitle)

    await expect(title).toHaveText(nonPreviewTitle)

    await expect(page.getByRole('button', { name: 'Publish' })).toBeEnabled()
    await page.getByRole('button', { name: 'Publish' }).click()

    await expect(page.getByText('Published')).toBeVisible({ timeout: 30_000 })

    await page.waitForURL(/\/home$/, { timeout: 30_000 })

    await page.goto('http://localhost:3000/home')
    await expect(page.locator('h1')).toHaveText(nonPreviewTitle)
  })
})

test.describe('Error states for invalid data', () => {
  test('submitting patches for invalid paths shows error feedback', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const title = page.locator('[data-payload-path="title"]').first()
    await expect(title).toBeVisible()

    await title.click()
    await expect(page.getByLabel('Visual editor popover')).toBeVisible()
    await page.getByLabel('Edit value').fill('Updated Title')

    const saveButton = page.getByRole('button', { name: 'Save' })
    await expect(saveButton).toBeEnabled()

    const response = await page.request.post('http://localhost:3000/api/payload-visual-editor', {
      data: {
        id: 'home',
        collection: 'pages',
        action: 'save',
        patches: [{ path: 'nonexistent.field', value: 'test' }],
      },
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(400)
    const responseData = await response.json()
    expect(responseData.error).toContain('must resolve to an existing string field')
  })

  test('submitting patches for non-string fields shows error feedback', async ({ page }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const response = await page.request.post('http://localhost:3000/api/payload-visual-editor', {
      data: {
        id: 'home',
        collection: 'pages',
        action: 'save',
        patches: [{ path: 'createdAt', value: 'not a date' }],
      },
      failOnStatusCode: false,
    })

    expect(response.status()).toBe(400)
    const responseData = await response.json()
    expect(responseData.error).toContain('must resolve to an existing string field')
  })

  test('non-editable elements without data-payload-path cannot be CMS-edited', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    page.setDefaultNavigationTimeout(60_000)
    page.setDefaultTimeout(60_000)

    await loginViaAdmin(page)

    await enterPreview(page, previewURL, /\/home$/)

    const visualEditorReady = page.locator('[data-payload-visual-editor-ready="true"]')
    await expect(visualEditorReady).toHaveCount(1)

    const elementsWithoutPayloadPath = page.locator(
      '*[class]:not([data-payload-path]):not([data-payload-visual-editor-ready])',
    )
    const firstNonEditable = elementsWithoutPayloadPath.first()
    await expect(firstNonEditable).toBeVisible()

    await firstNonEditable.click({ force: true })

    const popover = page.getByLabel('Visual editor popover')
    await expect(popover).toHaveCount(0)
  })
})