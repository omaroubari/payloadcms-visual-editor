import { RichText as PayloadRichText } from '@payloadcms/richtext-lexical/react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { RichText } from '../../exports/rsc.js'
import { createEditableAttrs } from '../../utilities.js'
import { withVisualEditing } from './with-visual-editing.js'

const data = {
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', format: 1, text: 'Original', version: 1 }],
        version: 1,
      },
    ],
    direction: null,
    format: '' as const,
    indent: 0,
    version: 1,
  },
}
const editable = createEditableAttrs({ header: data })

describe('rich text integrations', () => {
  it('keeps public markup identical to Payload with and without its container', () => {
    for (const disableContainer of [true, false]) {
      const props = { className: 'intro', data, disableContainer }
      expect(renderToStaticMarkup(createElement(RichText, props))).toBe(
        renderToStaticMarkup(createElement(PayloadRichText, props)),
      )
    }
  })

  it('marks exactly one preview container and preserves content formatting', () => {
    const html = renderToStaticMarkup(
      createElement(RichText, { ...editable('header'), className: 'intro', data }),
    )
    expect(html).toContain('data-payload-path="header"')
    expect(html).toContain('class="intro"')
    expect(html).toContain('<p><strong>Original</strong></p>')
    expect(html.match(/<div/g)).toHaveLength(1)
  })

  it('wraps a custom renderer only in preview and forwards its required props', () => {
    const Custom = withVisualEditing(
      ({ data: document, label }: { data: typeof data; label: string }) =>
        createElement('article', null, label, document.root.children[0].children[0].text),
    )
    const props = { data, label: 'Title ' }
    const html = renderToStaticMarkup(createElement(Custom, props))
    expect(html).toBe('<article>Title Original</article>')
    const marked = renderToStaticMarkup(createElement(Custom, { ...props, ...editable('header') }))
    expect(marked).toContain('data-payload-path="header"')
    expect(marked).toContain(html)
  })
})
