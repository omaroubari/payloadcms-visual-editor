import type { CollectionAfterReadHook, CollectionConfig, Config } from 'payload'

import { describe, expect, it } from 'vitest'

import { payloadVisualEditor } from './index.js'
import { metadataKey } from './utils/editing-metadata.js'

describe('preview afterRead hook', () => {
  const collection: CollectionConfig = {
    slug: 'pages',
    fields: [
      { name: 'title', type: 'text' },
      { name: 'hero', type: 'group', fields: [{ name: 'heading', type: 'text' }], localized: true },
    ],
  }
  const config = payloadVisualEditor({ collections: { pages: true } })({
    collections: [collection],
  } as Config)
  const hook = config.collections![0].hooks!.afterRead!.at(-1) as CollectionAfterReadHook
  const read = (doc: Record<string, unknown>, locale: string) =>
    hook({ context: { contentSourceMap: true }, doc, req: { locale } } as never)

  it('attaches editing metadata to a single-locale preview read', () => {
    const preview = read({ hero: { heading: 'Hello' }, title: 'Home' }, 'en')
    expect(preview.hero[metadataKey]).toEqual({ paths: { heading: 'hero.heading' }, version: 1 })
    expect(preview._sourceMap).toEqual({ 'hero.heading': 'Hello', title: 'Home' })
  })

  it('skips editing metadata when every locale is read', () => {
    const preview = read({ hero: { en: { heading: 'Hi' }, es: { heading: 'Hola' } } }, 'all')
    expect(Object.keys(preview.hero)).toEqual(['en', 'es'])
    expect(preview[metadataKey]).toBeUndefined()
    expect(preview._sourceMap).toBeUndefined()
  })
})
