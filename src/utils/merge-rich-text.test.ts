import { describe, expect, it } from 'vitest'

import { applyPatchesToDocument } from './payloadcms-patches.js'
import { createParagraphNode, createTextNode } from './rich-text-nodes.js'

function documentWithLink(url = '/start', value: unknown = 42) {
  return {
    root: {
      type: 'root',
      children: [
        createParagraphNode([
          {
            type: 'link',
            children: [{ ...createTextNode(' Go '), format: 9 }],
            fields: { linkType: 'custom', newTab: true, url },
          },
        ]),
        { type: 'upload', relationTo: 'media', value },
      ],
    },
  }
}

describe('rich text patches', () => {
  it('keeps the original link and upload when its label is split by formatting', () => {
    const body = documentWithLink()
    const value = documentWithLink()
    const link = value.root.children[0].children![0]
    link.children = [createTextNode('Read '), { ...createTextNode('more'), format: 1 }]
    const patch = () =>
      applyPatchesToDocument({ body }, [{ path: 'body', value }], {
        body: { type: 'richText', value: body },
      })
    expect(patch().body).toEqual(value)
    link.children[0].style = 'color: red'
    expect(patch).toThrow()
  })

  it('uses stored upload references even when preview data is populated', () => {
    const body = documentWithLink()
    const value = documentWithLink('/next', { id: 42, url: '/image.jpg' })
    const result = applyPatchesToDocument({ body }, [{ path: 'body', value }], {
      body: { type: 'richText', value: body },
    })
    expect(result.body).toEqual(documentWithLink('/next'))
    expect(body).toEqual(documentWithLink())
  })

  it('rejects removed embeds and unsafe custom links', () => {
    const body = documentWithLink()
    const truncated = documentWithLink()
    truncated.root.children.pop()
    for (const value of [truncated, documentWithLink('javascript:alert(1)')]) {
      expect(() =>
        applyPatchesToDocument({ body }, [{ path: 'body', value }], {
          body: { type: 'richText', value: body },
        }),
      ).toThrow()
    }
  })

  it('allows the first paragraph of an empty Lexical document', () => {
    const body = { root: { type: 'root', children: [] } }
    const value = {
      root: { type: 'root', children: [createParagraphNode([createTextNode('Hi')])] },
    }
    expect(
      applyPatchesToDocument({ body }, [{ path: 'body', value }], {
        body: { type: 'richText', value: body },
      }),
    ).toEqual({ body: value })
  })
})
