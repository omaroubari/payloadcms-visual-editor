# Rich text fields

A `richText` field needs two things to be editable. Its marker must carry the serialized Lexical value (`data-payload-rich-text`), and its renderer must subscribe to live previews of the edit. `editable(owner, 'field')` supplies the marker for a Lexical value. Pick the renderer path that matches what the site already has.

## Path A: the site renders with Payload's `RichText`, or has no renderer yet

Swap the import and keep the props:

```tsx
import { editable, RichText } from 'payloadcms-visual-editor'

<RichText {...editable(block, 'header')} data={block.header} className="prose" />
```

It accepts Payload's `RichText` props (`converters`, `disableIndent`, `disableTextAlign`, `disableContainer`, `className`).

- **Public pages**: without marker attributes, it renders Payload's standard markup.
- **Preview**: it wraps the content in a `div` that carries the marker and `className`. With `disableContainer`, the wrapper is a plain `div` and the public output stays unwrapped.

**Converters cross into a client component in preview.** Function-valued `converters` (custom blocks, `LinkJSXConverter` with `internalDocToHref`) must live in a shared `'use client'` module that wraps `RichText`. Otherwise public pages work and preview fails with a "functions cannot be passed to Client Components" error. The pattern:

```tsx
'use client'
import { RichText as EditableRichText, type RichTextProps } from 'payloadcms-visual-editor'

const converters = ({ defaultConverters }) => ({ ...defaultConverters /* custom nodes */ })

export function RichText(props: RichTextProps) {
  return <EditableRichText converters={converters} {...props} />
}
```

Server components then render `<RichText {...editable(block, 'header')} data={block.header} />` from this module.

## Path B: the site has its own client renderer that takes a Lexical `data` prop

Wrap it once in a `'use client'` module:

```tsx
'use client'
import { withVisualEditing } from 'payloadcms-visual-editor/client'
import { MyRichText } from './MyRichText'

export const RichText = withVisualEditing(MyRichText)
```

The wrapper forwards the renderer's existing props, and the renderer doesn't have to forward HTML attributes. If the existing renderer is a server component, for example one that defines converters in a server module, add `'use client'` to it first. Before you do, confirm that every component it imports is safe to use on the client.

## Path C: a custom integration that owns its markup

Call `useRichTextPreview(path, data)` from `/client` inside a client component. Put `data-payload-path` and `data-payload-rich-text` (both from `editable(...)`) on the wrapper element yourself.

## Empty fields

In preview, an empty rich text field renders an "Add rich text" placeholder so editors can fill it. When a wrapper skips empty values, skip only on public pages:

```tsx
if (!data || (!props['data-payload-path'] && !data.root.children.length)) return null
```

## What inline editing changes

Editors can change text, inline formatting (bold, italic, underline, and so on), link labels and custom link URLs. Internal link targets, uploads, embedded blocks and custom nodes are preserved as they are. Restructuring a document happens in the admin panel.

## Rendering outside Next.js

`RichText` lazy-loads the Lexical renderer. Render it with a streaming React server renderer, or put it inside a `Suspense` boundary.

**Done when** every `richText` field in the inventory renders through one of these paths. In preview, its wrapper carries both `data-payload-path` and `data-payload-rich-text`, and typing in the inline editor updates the page before you choose Apply.
