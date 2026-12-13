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
      path,
      error: expect.stringContaining('must resolve to an existing string field'),
    })
  })
}

test('reopens the rejected field and publishes the corrected value', async ({ page }) => {
  await enterHomePreview(page)
  await openToolbar(page)
  const heading = page.locator('[data-payload-path="hero.heading"]')
  const subheading = page.locator('[data-payload-path="hero.subheading"]')
  await stageFieldEdit(page, heading, 'Original edit')
  await stageFieldEdit(page, subheading, 'Another edit')

  // The editor prevents blank input. Exercise Payload's required-field validation.
  await page.route(
    `**${mutationPath}`,
    async (route) => {
      const data = route.request().postDataJSON()
      data.patches[0].value = ''
      await route.continue({ postData: JSON.stringify(data) })
    },
    { times: 1 },
  )

  const toolbar = page.locator(toolbarSelector)
  await toolbar.getByRole('button', { name: 'Publish' }).click()
  const popup = page.locator('[data-annotation-popup]')
  await expect(popup.getByRole('alert')).toContainText('Could not publish hero.heading')
  await expect(popup.getByRole('textbox')).toHaveAccessibleDescription(/This field is required/)
  await expect(popup.getByRole('textbox')).toHaveValue('Original edit')
  await popup.getByRole('textbox').fill('Corrected heading')
  await popup.getByRole('button', { name: 'Save' }).click()
  await expect(popup).toHaveCount(0)
  await heading.click({ position: { x: 16, y: 16 } })
  await expect(popup.getByRole('textbox')).toHaveValue('Corrected heading')
  await expect(popup.getByRole('alert')).toHaveCount(0)
  await popup.getByRole('button', { name: 'Cancel' }).click()
  await expect(popup).toHaveCount(0)
  expect(await applyToolbarAction(page, 'Publish')).toMatchObject({
    patches: [
      { path: 'hero.heading', value: 'Corrected heading' },
      { path: 'hero.subheading', value: 'Another edit' },
    ],
  })
})

test('keeps a failed draft available for retry when the network drops', async ({ page }) => {
  await enterHomePreview(page)
  await openToolbar(page)
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.heading"]'), 'Retry draft')
  await page.route(`**${mutationPath}`, (route) => route.abort(), { times: 1 })
  await page.locator(toolbarSelector).getByRole('button', { name: 'Save' }).click()

  const popup = page.locator('[data-annotation-popup]')
  await expect(popup.getByRole('alert')).toContainText(
    'Could not save hero.heading. Check your connection',
  )
  await popup.getByRole('button', { name: 'Cancel' }).click()
  await expect(popup).toHaveCount(0)
  expect(await applyToolbarAction(page, 'Save')).toMatchObject({
    patches: [{ path: 'hero.heading', value: 'Retry draft' }],
  })
})

test('offline Save and Publish leave both versions unchanged until retry', async ({
  page,
  context,
}) => {
  const id = await getHomeDocumentId(page)
  const published = await readDocument(page, id)
  const draft = await readDocument(page, id, true)
  const value = `Offline heading ${Date.now()}`
  await enterHomePreview(page)
  await openToolbar(page)
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.heading"]'), value)
  const toolbar = page.locator(toolbarSelector)
  const popup = page.locator('[data-annotation-popup]')
  await context.setOffline(true)
  for (const name of ['Save', 'Publish']) {
    const failed = page.waitForEvent('requestfailed', (req) => req.url().endsWith(mutationPath))
    await toolbar.getByRole('button', { name, exact: true }).click()
    expect((await failed).postDataJSON().action).toBe(name.toLowerCase())
    await expect(toolbar.getByRole('button', { name, exact: true })).toContainText(`${name} failed`)
    await expect(toolbar.getByRole('button', { name: 'Publish' })).toContainText('1')
    await expect(popup.getByRole('alert')).toContainText(
      `Could not ${name.toLowerCase()} hero.heading`,
    )
    await expect(popup.getByRole('textbox')).toHaveValue(value)
    await popup.getByRole('button', { name: 'Cancel' }).click()
    await expect(popup).toHaveCount(0)
  }
  await context.setOffline(false)
  expect((await readDocument(page, id)).hero.heading).toBe(published.hero.heading)
  expect((await readDocument(page, id, true)).hero.heading).toBe(draft.hero.heading)
  await applyToolbarAction(page, 'Publish')
  expect((await readDocument(page, id)).hero.heading).toBe(value)
})

test('returns all rejected paths without publishing the valid edit', async ({ page }) => {
  const id = await getHomeDocumentId(page)
  const before = await readDocument(page, id)
  const response = await page.request.post(mutationPath, {
    data: {
      id,
      collection: 'pages',
      action: 'publish',
      patches: [
        { path: 'hero.heading', value: '' },
        { path: 'title', value: '' },
        { path: 'hero.subheading', value: 'Must stay staged' },
      ],
    },
  })
  expect(response.status()).toBe(400)
  const { fieldErrors } = await response.json()
  expect(fieldErrors).toEqual(
    expect.arrayContaining([
      { path: 'hero.heading', message: expect.any(String) },
      { path: 'title', message: expect.any(String) },
    ]),
  )
  expect((await readDocument(page, id)).hero).toEqual(before.hero)
})

test('marks only rejected edits and clears each error independently', async ({ page }) => {
  await enterHomePreview(page)
  await openToolbar(page)
  const toolbar = page.locator(toolbarSelector)
  const popup = page.locator('[data-annotation-popup]')
  const errors = page.locator('[data-annotation-marker][data-error="true"]')
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.heading"]'), 'Bad heading')
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.subheading"]'), 'Keep this')
  await stageFieldEdit(
    page,
    page.locator('[data-payload-path="hero.announcement"]'),
    'Bad announcement',
  )
  await page.route(
    `**${mutationPath}`,
    (route) =>
      route.fulfill({
        status: 400,
        json: {
          fieldErrors: [
            { path: 'hero.heading', message: 'Use a shorter heading.' },
            { path: 'hero.announcement', message: 'Choose a unique announcement.' },
          ],
        },
      }),
    { times: 1 },
  )
  await toolbar.getByRole('button', { name: 'Publish' }).click()
  await expect(errors).toHaveText(['1', '3'])
  await expect(toolbar.getByText(/needs? attention/)).toHaveCount(0)
  await expect(popup.getByRole('alert')).toContainText('Use a shorter heading.')
  await popup.getByRole('textbox').fill('Short')
  await popup.getByRole('button', { name: 'Save' }).click()
  await expect(popup).toHaveCount(0)
  await expect(errors).toHaveText(['3'])
  await errors.click()
  await expect(popup.getByRole('alert')).toContainText('Choose a unique announcement.')
  await popup.getByRole('textbox').fill('New announcement')
  await popup.getByRole('button', { name: 'Save' }).click()
  await expect(popup).toHaveCount(0)
  await expect(errors).toHaveCount(0)
  expect(await applyToolbarAction(page, 'Publish')).toMatchObject({
    patches: [
      { path: 'hero.heading', value: 'Short' },
      { path: 'hero.subheading', value: 'Keep this' },
      { path: 'hero.announcement', value: 'New announcement' },
    ],
  })
})

test('reveals and hides failure text without jumping the mode switcher', async ({ page }) => {
  await enterHomePreview(page)
  await openToolbar(page)
  await stageFieldEdit(page, page.locator('[data-payload-path="hero.heading"]'), 'Review motion')
  await page.route(`**${mutationPath}`, (route) => route.abort())
  const toolbar = page.locator(toolbarSelector)
  for (const name of ['Save', 'Publish']) {
    const button = toolbar.getByRole('button', { name, exact: true })
    const motion = await button.evaluate(async (action) => {
      const pill = action.closest('[data-agentation-toolbar]')!
      const mode = pill.querySelector('#toggle-annotate-mode button')!
      const suffix = action.querySelector('[data-failure-suffix]')!
      const read = () => {
        const { left, right } = pill.getBoundingClientRect()
        return {
          inset: mode.getBoundingClientRect().left - left,
          right,
          width: suffix.getBoundingClientRect().width,
        }
      }
      const before = read()
      const frames = []
      const start = performance.now()
      if (!(action instanceof HTMLButtonElement)) throw new Error('Expected a toolbar button')
      action.click()
      while (performance.now() - start < 3400) {
        await new Promise(requestAnimationFrame)
        frames.push(read())
      }
      const peak = Math.max(...frames.map((frame) => frame.width))
      const middle = frames.filter(({ width }) => width > 0 && width < peak - 1)
      return {
        peak,
        intermediate: middle.length,
        final: frames.at(-1)!.width,
        shift: Math.max(...frames.map(({ right }) => Math.abs(right - before.right))),
        drift: Math.max(...frames.map(({ inset }) => Math.abs(inset - before.inset))),
      }
    })
    expect(motion.peak).toBeGreaterThan(20)
    expect(motion.intermediate).toBeGreaterThan(1)
    expect(motion.final).toBe(0)
    expect(motion.shift).toBeLessThan(1)
    expect(motion.drift).toBeLessThan(1)
    await page.locator('[data-annotation-popup]').getByRole('button', { name: 'Cancel' }).click()
    await expect(page.locator('[data-annotation-popup]')).toHaveCount(0)
  }

  await page.emulateMedia({ reducedMotion: 'reduce' })
  const save = toolbar.getByRole('button', { name: 'Save', exact: true })
  await save.click()
  await expect(save).toHaveAttribute('data-error', 'true')
  await expect(save.locator('[data-failure-suffix]')).toHaveCSS('transition-duration', '0s')
})
