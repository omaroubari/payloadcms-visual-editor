import type { Page } from '@playwright/test'

import { expect, test } from '@playwright/test'

import type { Page as ContentPage } from '../../dev/payload-types.js'

import { blockRichText, richTextNode } from '../../dev/helpers/blockRichText.js'
import {
  enterHomePreview,
  login,
  openToolbar,
  stageFieldEdit,
  toolbarSelector,
} from './helpers/visual-editor'

const mutationPath = '/api/payloadcms-visual-editor'

async function getHomeDocumentId(page: Page) {
  const response = await page.request.get('/api/pages', {
    params: { limit: 1, 'where[slug][equals]': 'home' },
  })
  await expect(response).toBeOK()

  const { docs } = (await response.json()) as { docs: ContentPage[] }
  expect(docs).toHaveLength(1)
  return docs[0].id
}

async function readDocument(page: Page, id: ContentPage['id'], draft = false) {
  const response = await page.request.get(`/api/pages/${id}`, {
    params: { depth: 0, draft: String(draft) },
  })
  await expect(response).toBeOK()
  return (await response.json()) as ContentPage
}

async function saveLayout(page: Page, id: ContentPage['id'], blocks: ContentPage['layout']) {
  const response = await page.request.patch(`/api/pages/${id}?draft=true`, {
    data: { _status: 'draft', layout: blocks },
  })
  await expect(response).toBeOK()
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

test('publishes an edit to both versions and the public page', async ({ browser, page }) => {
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

test('saves rich text with formatting, a link, and an embedded block', async ({ page }) => {
  const id = await getHomeDocumentId(page)
  const publishedBefore = await readDocument(page, id)
  const nextText = `Ready to launch ${Date.now()}`
  const nextURL = '/admin/collections/pages'

  const { layout } = await readDocument(page, id, true)
  const withEmbed = structuredClone(layout)
  const content = withEmbed[1]
  if (content.blockType !== 'workspace') {
    throw new Error('Expected Workspace')
  }
  content.items[0].richText = {
    root: {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            richTextNode('Launch with confidence', 1),
            richTextNode(' and '),
            {
              type: 'link',
              children: [richTextNode('explore the editor')],
              direction: null,
              fields: { linkType: 'custom', newTab: false, url: '/admin' },
              format: '',
              indent: 0,
              version: 3,
            },
            richTextNode('.'),
          ],
          direction: null,
          format: '',
          indent: 0,
          textFormat: 0,
          textStyle: '',
          version: 1,
        },
        {
          type: 'block',
          fields: {
            id: '679047ba47e05e7f11a7c233',
            blockName: '',
            blockType: 'callout',
            message: 'Preview your content before publishing.',
          },
          format: '',
          version: 2,
        },
      ],
      direction: null,
      format: '',
      indent: 0,
      version: 1,
    },
  }
  await saveLayout(page, id, withEmbed)
  try {
    await enterHomePreview(page)
    await openToolbar(page)

    const richText = page.locator('[data-payload-path="layout.1.items.0.richText"]')
    await richText.locator('strong').click()

    const editor = page.getByRole('region', { name: 'Rich text', exact: true })
    await expect(editor.getByText('Block preserved', { exact: true })).toBeVisible()
    await editor.getByRole('textbox', { name: 'Text segment 1', exact: true }).fill(nextText)
    await expect(richText.locator('strong')).toHaveText(nextText)
    await expect(richText.locator('aside')).toHaveText('Preview your content before publishing.')
    await expect(editor.getByRole('button', { name: 'Bold', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    const apply = page
      .locator('[data-annotation-popup]')
      .getByRole('button', { name: 'Apply changes', exact: true })
    await apply.click()
    await expect(editor).toHaveCount(0)

    // All descendants of the wrapper edit the same staged document.
    await richText.getByRole('link', { name: 'explore the editor' }).click()
    await expect(editor.getByRole('textbox', { name: 'Text segment 1', exact: true })).toHaveText(
      nextText,
    )
    const url = editor.getByRole('textbox', { name: 'Link URL', exact: true })
    await url.fill('javascript:alert(1)')
    await expect(apply).toBeDisabled()
    await expect(richText.locator('a')).toHaveAttribute('href', '/admin')
    await url.fill(nextURL)
    await expect(richText.locator('a')).toHaveAttribute('href', nextURL)
    await apply.click()
    await expect(editor).toHaveCount(0)

    expect(await applyToolbarAction(page, 'Save')).toMatchObject({
      action: 'save',
      patches: [{ path: 'layout.1.items.0.richText', value: { root: { type: 'root' } } }],
    })
    const published = await readDocument(page, id)
    expect(published.layout).toEqual(publishedBefore.layout)

    await enterHomePreview(page)
    await expect(richText.locator('strong')).toHaveText(nextText)
    await expect(richText.getByRole('link', { name: 'explore the editor' })).toHaveAttribute(
      'href',
      nextURL,
    )
    await expect(richText.locator('aside')).toHaveText('Preview your content before publishing.')
  } finally {
    await saveLayout(page, id, layout)
  }
})

test('edits a block header and a nested Workspace item in one draft', async ({ page }) => {
  const id = await getHomeDocumentId(page)
  const original = await readDocument(page, id, true)
  const published = await readDocument(page, id)
  const layout = structuredClone(original.layout)
  const content = layout[1]
  if (content.blockType !== 'workspace') {
    throw new Error('Expected Workspace')
  }
  content.items[1].richText = blockRichText('AI Meeting Scheduler', 'Original schedule', 'h3')
  await saveLayout(page, id, layout)
  try {
    await enterHomePreview(page)
    await openToolbar(page)

    const field = (path: string) => page.locator(`[data-payload-path="${path}"]`)
    for (const index of [1, 2, 3, 4, 5, 6, 7]) {
      await expect(field(`layout.${index}.header`)).toHaveAttribute(
        'data-payload-rich-text',
        /"root"/,
      )
    }
    const header = field('layout.2.header')
    const item = field('layout.1.items.1.richText')
    const editor = page.getByRole('region', { name: 'Rich text', exact: true })
    const apply = page.getByRole('button', { name: 'Apply changes', exact: true })
    const heading = `Features ${Date.now()}`
    const paragraph = `Updated schedule ${Date.now()}`
    const originalHeading = await header.locator('h2').innerText()
    await header.locator('h2').click()
    await editor.getByLabel('Text segment 1', { exact: true }).fill('Temporary preview')
    await expect(header.locator('h2')).toHaveText('Temporary preview')
    await page.keyboard.press('Escape')
    await expect(editor).toHaveCount(0)
    await expect(header.locator('h2')).toHaveText(originalHeading)
    await header.locator('h2').click()
    await editor.getByLabel('Text segment 1', { exact: true }).fill(heading)
    await apply.click()
    await expect(editor).toHaveCount(0)
    await expect(header.locator('h2')).toHaveText(heading)
    await header.locator('p').click()
    await editor.getByLabel('Text segment 1', { exact: true }).fill('Discard this revision')
    await expect(header.locator('h2')).toHaveText('Discard this revision')
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(editor).toHaveCount(0)
    await expect(header.locator('h2')).toHaveText(heading)
    await item.locator('p').click()
    const body = editor.getByLabel('Text segment 2', { exact: true })
    await body.fill(paragraph)
    await body.evaluate((element) => {
      const text = element.firstChild!
      window.getSelection()!.setBaseAndExtent(text, 0, text, 'Updated'.length)
    })
    await page.keyboard.press('Control+b')
    await expect(body).toHaveText('Updated')
    await expect(item.locator('p strong')).toHaveText('Updated')
    await editor.getByRole('button', { name: 'Undo' }).click()
    await expect(body).toHaveText(paragraph)
    await expect(item.locator('p strong')).toHaveCount(0)
    await editor.getByRole('button', { name: 'Redo' }).click()
    await expect(body).toHaveText('Updated')
    await page.keyboard.press('Control+Enter')
    await expect(editor).toHaveCount(0)
    await expect(item.locator('p strong')).toHaveText('Updated')
    expect((await readDocument(page, id, true)).layout).toEqual(layout)

    expect(await applyToolbarAction(page, 'Save')).toMatchObject({
      patches: [{ path: 'layout.2.header' }, { path: 'layout.1.items.1.richText' }],
    })
    expect((await readDocument(page, id)).layout).toEqual(published.layout)
    const draft = await readDocument(page, id, true)
    expect(draft.layout.slice(0, 1)).toEqual(original.layout.slice(0, 1))
    expect(draft.layout.slice(3)).toEqual(original.layout.slice(3))
    const before = original.layout[1]
    const after = draft.layout[1]
    if (before.blockType !== 'workspace' || after.blockType !== 'workspace') {
      throw new Error('Expected Workspace')
    }
    expect(after.items[0]).toEqual(before.items[0])
    expect(after.items[1].id).toEqual(before.items[1].id)
    await enterHomePreview(page)
    await expect(header.locator('h2')).toHaveText(heading)
    await expect(item.locator('p')).toHaveText(paragraph)
    await expect(item.locator('p strong')).toHaveText('Updated')
    await expect(item.locator('h3')).toHaveText('AI Meeting Scheduler')
  } finally {
    await saveLayout(page, id, original.layout)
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
        action: 'save',
        collection: 'pages',
        patches: [{ path, value: 'Invalid edit' }],
      },
    })

    expect(response.status()).toBe(400)
    expect(await response.json()).toMatchObject({
      error: expect.stringContaining('does not resolve to an editable field'),
      path,
    })
  })
}

test('reopens the rich text editor with its rejected draft and field error', async ({ page }) => {
  await enterHomePreview(page)
  await openToolbar(page)
  const path = 'layout.1.header'
  await page.locator(`[data-payload-path="${path}"] h2`).click()
  const editor = page.getByRole('dialog', { name: 'Edit rich text' })
  const heading = editor.getByLabel('Text segment 1', { exact: true })
  await heading.fill('A staged header')
  await editor.getByRole('button', { name: 'Apply changes' }).click()
  await expect(editor).toHaveCount(0)
  await page.route(`**${mutationPath}`, (route) =>
    route.fulfill({
      json: { fieldErrors: [{ message: 'Shorten the header.', path }] },
      status: 400,
    }),
  )
  await page.locator(toolbarSelector).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(editor.getByRole('alert')).toContainText('Shorten the header.')
  await expect(heading).toHaveText('A staged header')
  await heading.fill('Short')
  await editor.getByRole('button', { name: 'Apply changes' }).click()
  await expect(editor).toHaveCount(0)
  await expect(page.locator('[data-annotation-marker][data-error="true"]')).toHaveCount(0)
})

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
  context,
  page,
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
      action: 'publish',
      collection: 'pages',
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
      { message: expect.any(String), path: 'hero.heading' },
      { message: expect.any(String), path: 'title' },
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
        json: {
          fieldErrors: [
            { message: 'Use a shorter heading.', path: 'hero.heading' },
            { message: 'Choose a unique announcement.', path: 'hero.announcement' },
          ],
        },
        status: 400,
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

test('saves a button label and FAQ answer without changing neighboring rows', async ({ page }) => {
  const id = await getHomeDocumentId(page)
  const { layout } = await readDocument(page, id, true)
  const expected = structuredClone(layout)
  const faq = expected[6]
  const cta = expected[7]
  if (faq.blockType !== 'faqs' || cta.blockType !== 'cta' || !cta.links?.length) {
    throw new Error('Expected seeded FAQs and CTA')
  }
  faq.items[0].answer = 'Updated answer'
  cta.links[0].link.label = 'Join now'

  await enterHomePreview(page)
  await openToolbar(page)
  const link = page.locator('[data-payload-path="layout.7.links.0.link.label"]')
  await stageFieldEdit(page, link, 'Join now')
  await expect(link).toHaveAttribute('href', cta.links[0].link.url!)
  const trigger = page.locator('[data-slot="accordion-trigger"]').first()
  // Click the chevron at the right edge. The question itself opens its text editor.
  const width = await trigger.evaluate((button) => button.clientWidth)
  await trigger.click({ position: { x: width - 8, y: 16 } })
  const answer = page.locator('[data-payload-path="layout.6.items.0.answer"]')
  await expect(answer).toBeVisible()
  await stageFieldEdit(page, answer, 'Updated answer')
  try {
    await applyToolbarAction(page, 'Save')
    expect((await readDocument(page, id, true)).layout).toEqual(expected)
  } finally {
    await saveLayout(page, id, layout)
  }
})
