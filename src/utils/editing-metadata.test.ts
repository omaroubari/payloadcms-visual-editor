import type { Field } from 'payload'

import { describe, expect, it } from 'vitest'

import { editable } from '../utilities.js'
import { metadataKey } from './editing-metadata.js'
import { buildSourceMap, previewDocument, stripEditingMetadata } from './source-map.js'

describe('object-based editing', () => {
  const fields: Field[] = [
    { name: 'title', type: 'text' },
    { type: 'row', fields: [{ name: 'summary', type: 'textarea' }] },
    {
      type: 'tabs',
      tabs: [
        { fields: [{ name: 'intro', type: 'text' }], label: 'Intro' },
        { name: 'hero', fields: [{ name: 'heading', type: 'text' }] },
      ],
    },
    {
      name: 'layout',
      type: 'blocks',
      blocks: [
        {
          slug: 'features',
          fields: [
            { name: 'header', type: 'richText' },
            { name: 'features', type: 'array', fields: [{ name: 'title', type: 'text' }] },
          ],
        },
      ],
    },
    { name: 'custom', type: 'json' },
  ]
  const feature = { title: 'Same' }
  const doc = {
    _editable: 'mine',
    custom: { [metadataKey]: { paths: {}, version: 1 } },
    hero: { heading: 'Heading' },
    intro: 'Intro',
    layout: [
      {
        blockType: 'features',
        features: [feature, feature],
        header: { root: { type: 'root', children: [] } },
      },
    ],
    summary: '',
    title: 'Title',
  }

  it('keeps paths across JSON and prop spreads, even for identical rows', () => {
    const preview = previewDocument(fields, doc)
    expect(preview._sourceMap).toEqual(buildSourceMap(fields, doc))
    const copy: typeof doc = JSON.parse(JSON.stringify(preview))
    expect(editable(copy, 'summary')).toEqual({ 'data-payload-path': 'summary' })
    expect(editable(copy, 'intro')).toEqual({ 'data-payload-path': 'intro' })
    expect(editable({ ...copy.hero }, 'heading')).toEqual({ 'data-payload-path': 'hero.heading' })
    const block = copy.layout[0]
    expect(editable(block, 'header')).toEqual({
      'data-payload-path': 'layout.0.header',
      'data-payload-rich-text': JSON.stringify(block.header),
    })
    const [second, first] = [...block.features].reverse()
    expect(editable(second, 'title')).toEqual({ 'data-payload-path': 'layout.0.features.1.title' })
    expect(editable(first, 'title')).toEqual({ 'data-payload-path': 'layout.0.features.0.title' })
    expect(editable(copy, 'custom')).toEqual({})
    expect(editable(copy, 'layout')).toEqual({})
    expect(editable(doc, 'summary')).toEqual({})
    expect(editable(feature, 'title')).toEqual({})
    // @ts-expect-error Only keys on the supplied object are accepted.
    expect(editable(feature, 'titel')).toEqual({})
  })

  it('strips metadata from writes without changing the preview or arbitrary JSON', () => {
    const preview = previewDocument(fields, doc)
    expect(stripEditingMetadata(fields, preview)).toEqual(doc)
    expect(editable(preview.hero, 'heading')).toEqual({ 'data-payload-path': 'hero.heading' })
    expect(stripEditingMetadata(fields, { layout: preview.layout })).toEqual({ layout: doc.layout })
  })

  it('never replaces or strips a declared JSON field shaped like metadata', () => {
    const schema: Field[] = [...fields, { name: metadataKey, type: 'json' }]
    const custom = { ...doc, [metadataKey]: { paths: {}, version: 1 } }
    const preview = previewDocument(schema, custom)
    expect(preview[metadataKey]).toEqual(custom[metadataKey])
    expect(stripEditingMetadata(schema, preview)).toEqual(custom)
  })

  it('preserves existing content at the metadata key', () => {
    const custom = { ...doc, [metadataKey]: 'user value' }
    const preview = previewDocument(fields, custom)
    expect(preview[metadataKey]).toBe('user value')
    expect(editable(preview, 'title')).toEqual({})
    expect(stripEditingMetadata(fields, preview)).toEqual(custom)
  })
})
