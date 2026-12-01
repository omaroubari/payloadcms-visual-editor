import type { Page } from '@playwright/test'

import { expect, test } from '@playwright/test'

import type { Page as ContentPage } from '../../dev/payload-types.js'

import {
  enterHomePreview,
  login,
  openToolbar,
  stageFieldEdit,
  toolbarSelector,
} from './helpers/visual-editor'

const mutationPath = '/api/payload-visual-editor'

async function getHomeDocumentId(page: Page) {
  const response = await page.request.get('/api/pages', {
    params: { 'where[slug][equals]': 'home', limit: 1 },
  })
  await expect(response).toBeOK()

  const { docs } = (await response.json()) as { docs: ContentPage[] }
  expect(docs).toHaveLength(1)
  return docs[0].id
}

async function readDocument(page: Page, id: ContentPage['id'], draft = false) {
  const response = await page.request.get(`/api/pages/${id}`, {
    params: { draft: String(draft), depth: 0 },
  })
  await expect(response).toBeOK()
  return (await response.json()) as ContentPage
}

async function applyToolbarAction(page: Page, name: 'Publish' | 'Save') {
  const [response] = await Promise.all([
    page.waitForResponse(
      (result) =>
        new URL(result.url()).pathname === mutationPath && result.request().method() === 'POST',
    ),
    page.locator(toolbarSelector).getByRole('button', { name, exact: true }).click(),
  ])
  expect(response.status()).toBe(200)
  return response.request().postDataJSON()
}

// The tests update the same seeded home document. Keep them in one worker so
// a publish in one test cannot affect another test's draft assertions.
test.describe.configure({ mode: 'default' })

test.beforeEach(async ({ page }) => {
  await login(page)
})

test('saves two edits as one draft and preserves the published fields', async ({ page }) => {
  const id = await getHomeDocumentId(page)
  const publishedBefore = await readDocument(page, id)
  const draftBefore = await readDocument(page, id, true)
  const nextHeading = `Draft heading ${Date.now()}`
  const nextSubheading = `Draft subheading ${Date.now()}`

  await enterHomePreview(page)
  await openToolbar(page)

  const heading = page.locator('[data-payload-path="hero.heading"]')
  const subheading = page.locator('[data-payload-path="hero.subheading"]')
  await stageFieldEdit(page, heading, nextHeading)
  await stageFieldEdit(page, subheading, nextSubheading)

  const draftBeforeSave = await readDocument(page, id, true)
  expect(draftBeforeSave.hero).toEqual(draftBefore.hero)

  expect(await applyToolbarAction(page, 'Save')).toMatchObject({
    action: 'save',
    patches: [
      { path: 'hero.heading', value: nextHeading },
      { path: 'hero.subheading', value: nextSubheading },
    ],
  })

  const draft = await readDocument(page, id, true)
  expect(draft.hero).toMatchObject({ heading: nextHeading, subheading: nextSubheading })

  const published = await readDocument(page, id)
  expect(published.hero).toMatchObject({
    heading: publishedBefore.hero.heading,
    subheading: publishedBefore.hero.subheading,
  })

  await enterHomePreview(page)
  await expect(heading).toHaveText(nextHeading)
  await expect(subheading).toHaveText(nextSubheading)
})

test('publishes an edit to both versions and the public page', async ({ page, browser }) => {
  const id = await getHomeDocumentId(page)
  const nextHeading = `Published heading ${Date.now()}`

  await enterHomePreview(page)
  await openToolbar(page)
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.heading"]'), nextHeading)
  await applyToolbarAction(page, 'Publish')

  const published = await readDocument(page, id)
  expect(published._status).toBe('published')
  expect(published.hero.heading).toBe(nextHeading)

  const draft = await readDocument(page, id, true)
  expect(draft.hero.heading).toBe(nextHeading)

  const publicPage = await browser.newPage({ baseURL: new URL(page.url()).origin })
  try {
    await publicPage.goto('/home', { waitUntil: 'domcontentloaded' })
    await expect(publicPage.getByRole('heading', { level: 1 })).toHaveText(nextHeading)
    await expect(publicPage.locator(toolbarSelector)).toHaveCount(0)
  } finally {
    await publicPage.close()
  }
})

for (const { label, path } of [
  { label: 'an unknown field', path: 'nonexistent.field' },
  { label: 'a non-string field', path: 'hero' },
]) {
  test(`rejects a patch targeting ${label}`, async ({ page }) => {
    const id = await getHomeDocumentId(page)
    const response = await page.request.post(mutationPath, {
      data: {
        id,
        collection: 'pages',
        action: 'save',
        patches: [{ path, value: 'Invalid edit' }],
      },
    })

    expect(response.status()).toBe(400)
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('must resolve to an existing string field'),
    })
  })
}
