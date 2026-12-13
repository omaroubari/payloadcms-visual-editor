import { describe, expect, it } from 'vitest'

import type { RichTextValue } from '../../utils/rich-text.js'

import { createParagraphNode, createTextNode } from '../../utils/rich-text-nodes.js'
import { findNode, formatText, replaceNode } from './editor-state.js'

describe('rich text editor state', () => {
  it('formats just the selected words and keeps the style and surrounding text', () => {
    const text = { ...createTextNode('one two three'), format: 1, style: 'color: red;' }
    const value = { root: { type: 'root', children: [createParagraphNode([text])] } }
    const result = formatText(value, [0, 0], 2, 4, 7)
    expect(result.path).toEqual([0, 1])
    expect(result.value.root.children[0].children).toEqual([
      { ...text, text: 'one ' },
      { ...text, format: 3, text: 'two' },
      { ...text, text: ' three' },
    ])
    expect(text.text).toBe('one two three')
  })

  it('changes the selected text leaf while retaining its enclosing link and untouched nodes', () => {
    const media = { type: 'upload', relationTo: 'media', value: 'media-id', version: 3 }
    const custom = { type: 'custom', children: [createTextNode('Protected text')], version: 7 }
    const link = {
      type: 'link',
      children: [{ ...createTextNode('Original'), format: 1, style: 'color: red;' }],
      fields: { linkType: 'custom', newTab: true, url: '/original' },
    }
    const value: RichTextValue = {
      root: { type: 'root', children: [createParagraphNode([link, media, custom])], version: 1 },
    }
    const path = [0, 0, 0]
    const edited = replaceNode(value, path, { ...link.children[0], text: 'Edited' })
    const children = edited.root.children[0].children
    expect(children?.[0]).toEqual({
      ...link,
      children: [{ ...link.children[0], text: 'Edited' }],
    })
    expect(children?.[1]).toBe(media)
    expect(children?.[2]).toBe(custom)
    expect(findNode(value.root, path)?.text).toBe('Original')
  })

  it('adds a canonical text node when typing in an empty paragraph', () => {
    const paragraph = createParagraphNode([])
    const value: RichTextValue = { root: { type: 'root', children: [paragraph] } }
    const path = [0, 0]
    expect(findNode(value.root, path)).toEqual(createTextNode(''))
    expect(paragraph.children).toEqual([])
    expect(replaceNode(value, path, createTextNode('New')).root.children).toEqual([
      createParagraphNode([createTextNode('New')]),
    ])
  })

  it('adds a canonical paragraph and text node when typing in an empty document', () => {
    const value: RichTextValue = { root: { type: 'root', children: [] } }
    const path = [0, 0]
    expect(findNode(value.root, path)).toEqual(createTextNode(''))
    expect(value.root.children).toEqual([])
    expect(replaceNode(value, path, createTextNode('New')).root.children).toEqual([
      createParagraphNode([createTextNode('New')]),
    ])
  })
})
