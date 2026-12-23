import type { Payload } from 'payload'

import config from '@payload-config'
import { getPayload } from 'payload'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import type { ContentSourceMap, RichTextValue } from '../../src/index.js'

import { seed } from '../../dev/seed.js'
import { visualEditorMutationHandler } from '../../src/endpoints/visualEditorMutationHandler.js'
import { createEditableAttrs, editable } from '../../src/index.js'
import { parsePatches } from '../../src/utils/parse-patches.js'
import { applyPatchesToDocument } from '../../src/utils/payloadcms-patches.js'
import { isRichTextValue } from '../../src/utils/rich-text.js'
import { buildEditableFieldMap, buildSourceMap } from '../../src/utils/source-map.js'

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })

  const { docs } = await payload.find({
    collection: 'pages',
    draft: true,
    limit: 1,
    pagination: false,
    where: {
      slug: {
        equals: 'home',
      },
    },
  })

  const page = docs[0]

  if (page) {
    const resetHero = {
      ...page.hero,
      heading: 'One CRM. Every customer.',
      subheading:
        'Leads, deals, tasks, and conversations — all through a single unified CRM. Start selling in seconds.',
    }

    await payload.update({
      id: page.id,
      collection: 'pages',
      context: { disableRevalidate: true },
      data: {
        hero: resetHero,
        title: 'Home',
      },
    })

    await payload.update({
      id: page.id,
      collection: 'pages',
      context: { disableRevalidate: true },
      data: {
        hero: resetHero,
        title: 'Home',
      },
      draft: true,
    })
  }
})

afterAll(async () => {
  await payload?.destroy()
})

describe('Preview source map integration', () => {
  test('source maps include text inside rows and exclude unsupported fields', () => {
    const content = {
      root: { type: 'root', children: [], direction: null, format: '', indent: 0, version: 1 },
    }

    const sourceMap = buildSourceMap(
      [
        { name: 'title', type: 'text' },
        { name: 'summary', type: 'textarea' },
        { name: 'status', type: 'select', options: ['draft', 'published'] },
        { name: 'content', type: 'richText' },
        { name: 'metadata', type: 'json' },
        { name: 'author', type: 'relationship', relationTo: 'users' },
        {
          name: 'items',
          type: 'array',
          fields: [{ name: 'label', type: 'text' }],
        },
        {
          name: 'layout',
          type: 'blocks',
          blocks: [
            {
              slug: 'cta',
              fields: [{ name: 'heading', type: 'text' }],
            },
          ],
        },
        {
          name: 'hero',
          type: 'group',
          fields: [
            { name: 'heading', type: 'text' },
            { name: 'asset', type: 'upload', relationTo: 'media' },
          ],
        },
      ] as never,
      {
        author: 'user-id',
        content,
        hero: {
          asset: 'media-id',
          heading: 'Nested Hero',
        },
        items: [{ label: 'Array Label' }],
        layout: [{ blockType: 'cta', heading: 'Block Heading' }],
        metadata: { title: 'Metadata Title' },
        status: 'draft',
        summary: 'Editable Summary',
        title: 'Editable Title',
      },
    )

    expect(sourceMap).toEqual({
      content,
      'hero.heading': 'Nested Hero',
      'items.0.label': 'Array Label',
      'layout.0.heading': 'Block Heading',
      summary: 'Editable Summary',
      title: 'Editable Title',
    })
  })

  test('preview reads include schema-aware source map entries for root and nested text fields', async () => {
    const { docs } = await payload.find({
      collection: 'pages',
      context: {
        contentSourceMap: true,
      },
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'home',
        },
      },
    })

    const page = docs[0]

    expect(page).toBeDefined()
    expect(editable(page, 'title')).toEqual({ 'data-payload-path': 'title' })
    expect(editable(page.hero, 'heading')).toEqual({ 'data-payload-path': 'hero.heading' })
    expect(editable(page.hero, 'type')).toEqual({})
    const block = page.layout[2]
    if (block.blockType !== 'integrations') {
      throw new Error('Expected seeded Integrations block')
    }
    expect(editable(block.items[0], 'title')).toEqual({
      'data-payload-path': 'layout.2.items.0.title',
    })
    expect(page?._sourceMap).toMatchObject({
      'hero.heading': 'One CRM. Every customer.',
      'hero.subheading':
        'Leads, deals, tasks, and conversations — all through a single unified CRM. Start selling in seconds.',
      title: 'Home',
    })
    expect(page?._sourceMap).not.toHaveProperty('hero.type')
    expect(page?._sourceMap).toMatchObject({
      'layout.1.header': { root: { type: 'root' } },
      'layout.1.items.1.richText': { root: { type: 'root' } },
      'layout.2.header': { root: { type: 'root' } },
    })
    expect(Object.keys(page?._sourceMap ?? {})).not.toContain('layout.1.media')
  })

  test('non-preview reads omit the source map and unknown paths return no attrs', async () => {
    const { docs } = await payload.find({
      collection: 'pages',
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'home',
        },
      },
    })

    const page = docs[0]
    expect(editable(page, 'title')).toEqual({})
    expect(editable(page.hero, 'heading')).toEqual({})
    const byPath = createEditableAttrs(page?._sourceMap as ContentSourceMap | undefined)
    const editableWithEmptyValue = createEditableAttrs({ title: '' })

    expect(page?._sourceMap).toBeUndefined()
    expect(byPath('title')).toEqual({})
    expect(byPath('does-not-exist')).toEqual({})
    expect(editableWithEmptyValue('title')).toEqual({ 'data-payload-path': 'title' })
  })
})

describe('Visual editor save mutation', () => {
  function applyPagePatches(document: Record<string, unknown>, input: unknown) {
    const patches = parsePatches(input)
    const fields = buildEditableFieldMap(payload.collections.pages.config.fields, document)
    return applyPatchesToDocument(document, patches, fields)
  }

  test('applies typed patches only to editable fields in the page schema', () => {
    const document = { title: 'Home', views: 10 }
    expect(applyPagePatches(document, [{ path: 'title', value: 'Updated Home' }])).toMatchObject({
      title: 'Updated Home',
    })
    for (const path of ['hero.heading', 'views']) {
      expect(() => applyPagePatches(document, [{ path, value: 'Ten' }])).toThrow(
        'Patch path does not resolve to an editable field',
      )
    }
    expect(() => applyPagePatches(document, [{ path: '', value: 'Home' }])).toThrow(
      'Patch path is required',
    )
    expect(() => applyPagePatches(document, [{ path: 'title', value: 123 }])).toThrow(
      'Patch value for "title" must be a string',
    )
  })

  test('applyPatchesToDocument updates existing nested string paths', () => {
    expect(
      applyPagePatches(
        {
          hero: {
            heading: 'One CRM. Every customer.',
            subheading:
              'Leads, deals, tasks, and conversations — all through a single unified CRM. Start selling in seconds.',
          },
          title: 'Home',
        },
        [
          { path: 'hero.heading', value: 'Nested Heading' },
          { path: 'hero.subheading', value: 'Nested Subheading' },
        ],
      ),
    ).toMatchObject({
      hero: {
        heading: 'Nested Heading',
        subheading: 'Nested Subheading',
      },
      title: 'Home',
    })
  })

  test('save mutation persists title changes as a draft update for pages', async () => {
    const { docs } = await payload.find({
      collection: 'pages',
      draft: true,
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'home',
        },
      },
    })

    const page = docs[0]

    expect(page).toBeDefined()

    const userResult = await payload.find({
      collection: 'users',
      limit: 1,
      pagination: false,
      where: {
        email: {
          equals: 'dev@payloadcms.com',
        },
      },
    })

    const user = userResult.docs[0]
    const nextTitle = `Home Draft ${Date.now()}`

    const response = await visualEditorMutationHandler({
      context: { disableRevalidate: true },
      headers: new Headers(),
      json: () =>
        Promise.resolve({
          id: page.id,
          action: 'save',
          collection: 'pages',
          patches: [{ path: 'title', value: nextTitle }],
        }),
      payload,
      user,
    } as never)

    expect(response.status).toBe(200)

    const draftPage = await payload.findByID({
      id: page.id,
      collection: 'pages',
      draft: true,
    })
    const publishedPage = await payload.findByID({
      id: page.id,
      collection: 'pages',
    })

    expect(draftPage.title).toBe(nextTitle)
    expect(publishedPage.title).toBe('Home')

    await payload.update({
      id: page.id,
      collection: 'pages',
      context: { disableRevalidate: true },
      data: {
        title: 'Home',
      },
      draft: true,
    })
  })

  test('save mutation rejects malformed and out-of-scope patches before updating', async () => {
    const { docs } = await payload.find({
      collection: 'pages',
      draft: true,
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'home',
        },
      },
    })

    const page = docs[0]

    expect(page).toBeDefined()

    const userResult = await payload.find({
      collection: 'users',
      limit: 1,
      pagination: false,
      where: {
        email: {
          equals: 'dev@payloadcms.com',
        },
      },
    })

    const user = userResult.docs[0]

    for (const patches of [
      [null],
      [123],
      [{}],
      [
        { path: 'title', value: 'Do not persist' },
        { path: 'hero.subheading', value: false },
      ],
      [{ path: '', value: 'Missing path' }],
      [{ path: 'title', value: 123 }],
      [{ op: 'replace', path: 'title', value: 'Unsupported operation' }],
      [{ path: 'hero.links', value: 'Unsupported non-string target' }],
      [{ path: 'hero.type', value: 'none' }],
      [{ fieldType: 'text', path: 'hero.type', value: 'none' }],
      [{ path: 'layout.1.header.root.children.0.children.0.text', value: 'Nested text node' }],
      [{ path: 'layout.1.header', value: 'Invalid rich-text value' }],
      [{ path: 'title', value: { root: { type: 'root', children: [], version: 1 } } }],
      [
        {
          path: 'layout.1.header',
          value: { root: { type: 'root', children: [null], version: 1 } },
        },
      ],
    ] as unknown[]) {
      const response = await visualEditorMutationHandler({
        context: { disableRevalidate: true },
        headers: new Headers(),
        json: () =>
          Promise.resolve({
            id: page.id,
            action: 'save',
            collection: 'pages',
            patches,
          }),
        payload,
        user,
      } as never)

      expect(response.status).toBe(400)
    }

    const draftPage = await payload.findByID({
      id: page.id,
      collection: 'pages',
      draft: true,
    })

    expect(draftPage.title).toBe('Home')
  })

  test('returns each schema mismatch without updating a valid sibling', async () => {
    const {
      docs: [page],
    } = await payload.find({
      collection: 'pages',
      draft: true,
      limit: 1,
      where: { slug: { equals: 'home' } },
    })
    const {
      docs: [user],
    } = await payload.find({
      collection: 'users',
      limit: 1,
      where: { email: { equals: 'dev@payloadcms.com' } },
    })
    const response = await visualEditorMutationHandler({
      headers: new Headers(),
      json: () =>
        Promise.resolve({
          id: page.id,
          action: 'save',
          collection: 'pages',
          patches: [
            { path: 'title', value: 'Do not persist' },
            { path: 'hero.type', value: 'none' },
            { path: 'layout.1.header', value: 'Flattened' },
            { path: 'hero.subheading', value: { root: { type: 'root', children: [] } } },
          ],
        }),
      payload,
      user,
    } as never)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      fieldErrors: [
        { path: 'hero.type' },
        { path: 'layout.1.header' },
        { path: 'hero.subheading' },
      ],
      path: 'hero.type',
    })
    const draft = await payload.findByID({ id: page.id, collection: 'pages', draft: true })
    expect(draft.title).toBe(page.title)
  })

  test('saves and publishes block and array edits while preserving surrounding content', async () => {
    const {
      docs: [page],
    } = await payload.find({
      collection: 'pages',
      context: { contentSourceMap: true },
      depth: 0,
      limit: 1,
      where: { slug: { equals: 'home' } },
    })
    const {
      docs: [user],
    } = await payload.find({
      collection: 'users',
      limit: 1,
      where: { email: { equals: 'dev@payloadcms.com' } },
    })

    const block = page.layout[1]
    if (block.blockType !== 'workspace') {
      throw new Error('Expected Workspace')
    }
    const original = block.header

    if (!isRichTextValue(original)) {
      throw new Error('Expected seeded Lexical block header')
    }

    const attrs = editable(block, 'header')
    expect(attrs).toEqual(
      createEditableAttrs(page._sourceMap as ContentSourceMap)('layout.1.header'),
    )
    expect(attrs).toEqual({
      'data-payload-path': 'layout.1.header',
      'data-payload-rich-text': JSON.stringify(original),
    })

    const content: RichTextValue = structuredClone(original)
    const firstText = content.root.children[0]?.children?.[0]

    if (firstText?.type !== 'text') {
      throw new Error('Expected a text node at the start of the Lexical block header')
    }

    firstText.text = 'Launch with updated copy'
    firstText.format = 3

    const read = async (draft = false) => {
      const doc = await payload.findByID({ id: page.id, collection: 'pages', depth: 0, draft })
      return doc.layout
    }

    const originalLayout = await read()
    const expected = structuredClone(originalLayout)
    const intro = expected[1]
    const integrations = expected[2]
    if (intro.blockType !== 'workspace' || integrations.blockType !== 'integrations') {
      throw new Error('Expected seeded Workspace and Integrations blocks')
    }
    intro.description = 'Editor preview'
    integrations.items[1].title = 'Review code'
    integrations.items[1].description = 'Check the changes before merging.'

    const mutate = (action: 'publish' | 'save') =>
      visualEditorMutationHandler({
        context: { disableRevalidate: true },
        headers: new Headers(),
        json: () =>
          Promise.resolve({
            id: page.id,
            action,
            collection: 'pages',
            patches: [
              { path: 'layout.1.header', value: content },
              { path: 'layout.1.description', value: intro.description },
              { path: 'layout.2.items.1.title', value: integrations.items[1].title },
              { path: 'layout.2.items.1.description', value: integrations.items[1].description },
            ],
          }),
        payload,
        user,
      } as never)

    const updated = [...expected.slice(0, 1), { ...intro, header: content }, ...expected.slice(2)]
    try {
      const saved = await mutate('save')
      expect(saved.status, await saved.text()).toBe(200)
      expect(await read(true)).toEqual(updated)
      expect(await read()).toEqual(originalLayout)

      const published = await mutate('publish')
      expect(published.status, await published.text()).toBe(200)
      expect(await read()).toEqual(updated)
    } finally {
      await payload.update({
        id: page.id,
        collection: 'pages',
        context: { disableRevalidate: true },
        data: { layout: page.layout },
      })
      expect(await read()).toEqual(originalLayout)
    }
  })

  test('save mutation persists title changes directly for non-draft posts', async () => {
    const { docs } = await payload.find({
      collection: 'posts',
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'non-draft-post',
        },
      },
    })

    const post = docs[0] as unknown as { id: number | string; title: string } | undefined

    if (!post) {
      throw new Error('Expected seeded non-draft post')
    }

    const userResult = await payload.find({
      collection: 'users',
      limit: 1,
      pagination: false,
      where: {
        email: {
          equals: 'dev@payloadcms.com',
        },
      },
    })

    const user = userResult.docs[0]
    const originalTitle = post.title
    const nextTitle = `Direct Save ${Date.now()}`

    const response = await visualEditorMutationHandler({
      context: { disableRevalidate: true },
      headers: new Headers(),
      json: () =>
        Promise.resolve({
          id: post.id,
          action: 'save',
          collection: 'posts',
          patches: [{ path: 'title', value: nextTitle }],
        }),
      payload,
      user,
    } as never)

    expect(response.status).toBe(200)

    const updatedPost = await payload.findByID({
      id: post.id,
      collection: 'posts',
    })

    expect(updatedPost.title).toBe(nextTitle)

    await payload.update({
      id: post.id,
      collection: 'posts',
      data: {
        title: originalTitle,
      },
    })
  })

  test('publish mutation applies pending title changes and publishes pages', async () => {
    const { docs } = await payload.find({
      collection: 'pages',
      draft: true,
      limit: 1,
      pagination: false,
      where: {
        slug: {
          equals: 'home',
        },
      },
    })

    const page = docs[0]

    expect(page).toBeDefined()

    const userResult = await payload.find({
      collection: 'users',
      limit: 1,
      pagination: false,
      where: {
        email: {
          equals: 'dev@payloadcms.com',
        },
      },
    })

    const user = userResult.docs[0]
    const nextTitle = `Published Home ${Date.now()}`

    const response = await visualEditorMutationHandler({
      context: { disableRevalidate: true },
      headers: new Headers(),
      json: () =>
        Promise.resolve({
          id: page.id,
          action: 'publish',
          collection: 'pages',
          patches: [{ path: 'title', value: nextTitle }],
        }),
      payload,
      user,
    } as never)

    expect(response.status).toBe(200)

    const publishedPage = await payload.findByID({
      id: page.id,
      collection: 'pages',
    })

    expect(publishedPage.title).toBe(nextTitle)
    expect(publishedPage._status).toBe('published')

    await payload.update({
      id: page.id,
      collection: 'pages',
      context: { disableRevalidate: true },
      data: {
        title: 'Home',
      },
    })
  })
})

test('startup preserves Home edits and an explicit seed restores the published Tailark page', async () => {
  const readHome = async () => {
    const result = await payload.find({
      collection: 'pages',
      depth: 0,
      where: { slug: { equals: 'home' } },
    })
    expect(result.totalDocs).toBe(1)
    return result.docs[0]
  }

  const home = await readHome()
  const mediaCount = await payload.count({ collection: 'media' })
  await payload.update({
    id: home.id,
    collection: 'pages',
    context: { disableRevalidate: true },
    data: {
      _status: 'published',
      hero: { ...home.hero, heading: 'Edited headline' },
      layout: home.layout.slice(0, 1),
    },
  })

  await seed(payload, { preserveHome: true })
  expect((await readHome()).hero.heading).toBe('Edited headline')

  await seed(payload)
  const restored = await readHome()
  expect(restored).toMatchObject({
    id: home.id,
    _status: 'published',
    hero: { type: 'highImpact', heading: 'One CRM. Every customer.', media: home.hero.media },
  })
  expect(restored.layout.map((block) => block.blockType)).toEqual([
    'logoCloud',
    'workspace',
    'integrations',
    'stats',
    'pipeline',
    'pricing',
    'faqs',
    'cta',
    'footer',
  ])
  expect(await payload.count({ collection: 'media' })).toEqual(mediaCount)
})
