# Payload Visual Editor

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Edit CMS content directly on your live pages. Annotate everything else.

**Payload Visual Editor** eliminates the round-trip between your frontend and the admin panel. Content editors click and edit text fields right where they appear on the page. For layout, styling, and components, switch to Annotate mode to leave visual feedback and copy it as Markdown.

## Features

- **Inline Content Editing** — Edit text, textarea, and Lexical rich text fields in preview, then save a draft or publish from the toolbar.
- **Visual Annotation Mode** — Place numbered markers anywhere on the page — perfect for elements that live in code rather than your CMS
- **Feedback Export** — Copy annotations as Markdown. MCP and webhooks are coming soon.
- **Draft-Aware** — Full integration with Payload's draft mode, including save and publish from the toolbar
- **React Component Detection** — Annotate with React component paths in development mode
- **Draggable & Customizable** — Repositionable toolbar, dark/light theme, 7 marker colors, keyboard shortcuts (`Cmd+Shift+F` to toggle)
- **Per-Collection Configuration** — Enable or disable editing per Payload collection

## Demo
https://github.com/user-attachments/assets/746a7f89-88c8-44b0-87ff-1c53a08c028f

## Installation

```bash
npm install payloadcms-visual-editor
# or
pnpm add payloadcms-visual-editor
# or
yarn add payloadcms-visual-editor
```

### Requirements

- Payload CMS 3.x
- Draft mode configured on your collections

> **Note:** The visual editor requires Payload's [draft mode](https://payloadcms.com/docs/versions/drafts) to be enabled. When fetching documents, pass `contentSourceMap: true` in the query `context` only for preview requests to enable editing metadata.

## Quick Start

### 1. Add the plugin to your Payload config

```ts
// payload.config.ts
import { payloadVisualEditor } from 'payloadcms-visual-editor'

export default buildConfig({
  plugins: [
    payloadVisualEditor({
      collections: {
        pages: true,
        posts: true,
      },
    }),
  ],
})
```

### 2. Mark fields and mount the toolbar

Pass the object that owns the field and its property name to `editable`. TypeScript suggests keys from the object. Unsupported fields and ordinary reads return `{}`, so the same components work on the public site.

```tsx
import { editable, RichText } from 'payloadcms-visual-editor'
import { VisualEditorToolbar } from 'payloadcms-visual-editor/client'

// In your page component, use your trusted preview flag for the query.
const page = await payload.findByID({
  collection: 'pages',
  id,
  context: { contentSourceMap: draft },
  draft,
})

return (
  <>
    <main>
      <h1 {...editable(page.hero, 'heading')}>{page.hero.heading}</h1>
      {page.layout.map((block) =>
        block.blockType === 'features' ? (
          <section key={block.id}>
            <RichText {...editable(block, 'header')} data={block.header} />
            {block.features.map((feature) => (
              <div key={feature.id}>
                <h3 {...editable(feature, 'title')}>{feature.title}</h3>
                <p {...editable(feature, 'description')}>{feature.description}</p>
              </div>
            ))}
          </section>
        ) : null,
      )}
    </main>
    {draft && page._sourceMap && (
      <VisualEditorToolbar
        documentInfo={{ id: page.id, collection: 'pages', hasDrafts: true }}
        key={page.id}
      />
    )}
  </>
)
```

Keep the original object or spread its props when passing it to a component. Rebuilding an object from just `{ title, description }` drops its metadata. Filtering or reordering rows for display keeps each row's original Payload path.

In preview, these objects also carry a `__payloadVisualEditor` property. Don't spread a Payload object directly onto an HTML element, such as `<a {...link}>`. Pass the props the element needs instead. Reads with `locale: 'all'` return no editing metadata.

`RichText` loads the optional `@payloadcms/richtext-lexical` renderer on first use. Next.js handles this through streaming rendering. If you render outside Next.js, use a streaming React server renderer or a Suspense boundary.

Without editable attributes, `RichText` uses Payload's standard markup. In preview it subscribes to the field and puts the marker on the container. With `disableContainer`, the public output stays unwrapped and preview uses a plain div for the click target.

### 3. Customize rendering if needed

You can pass Payload's usual `converters`, `disableIndent`, and `disableTextAlign` props. In Next.js, define function-valued converters inside a shared `'use client'` renderer so they don't cross the server/client boundary. See `dev/components/rich-text.tsx`.

If you already have a client renderer that takes a Lexical `data` prop, wrap it once. Its existing props are forwarded, and it doesn't have to forward HTML attributes.

```tsx
'use client'

import { withVisualEditing } from 'payloadcms-visual-editor/client'
import { MyRichText } from './MyRichText'

export const RichText = withVisualEditing(MyRichText)
```

Use the same `<RichText {...editable(page, 'header')} data={page.header} />` at each call site. For a custom integration that owns its own markup, the lower-level `useRichTextPreview(path, data)` hook remains available from `/client`.

### 4. Start editing

Only supply the source map in authenticated preview. Rich text markers include the serialized Lexical value in `data-payload-rich-text` so the editor can preserve details that aren't visible in the rendered page.

Select words within a text segment to format them, or place the caret inside a segment to format the whole segment. Use Cmd or Ctrl with B, I, or U for bold, italic, or underline. Cmd/Ctrl+Z undoes an edit, Shift+Cmd/Ctrl+Z redoes it, and Cmd/Ctrl+Enter applies changes.

Edit link labels inline and custom URLs below the text. Internal link destinations, uploads, embedded blocks, and custom nodes stay intact. Use Payload's admin editor to restructure the document or replace embeds.

Choose **Apply changes** to stage the edit, then **Save** or **Publish** in the toolbar. With live preview enabled, typing, formatting, undo, and redo update the page immediately. Cancel restores the previous staged edit or the original field. Invalid link destinations stay out of the preview.

For text, textarea, and rich text fields in blocks and arrays, include the zero-based row indexes in the field path. The demo uses `layout.0.header` for the first block's header and `layout.0.items.1.richText` for its second Content item. Both render through `dev/components/rich-text.tsx`.

If you already have a SQLite demo database from before the block conversion, run `node dev/scripts/migrate-block-rich-text.mjs` with Node 24 before starting the dev server. The script backs up the database and converts the existing block and item copy in both pages and page versions. Fresh demo databases use the new fields automatically.

Open a draft page on your frontend and activate the toolbar at the bottom of the viewport.

- **Content edit mode** lets you stage replacements for Payload fields. Save on a draft-enabled collection keeps the edits queued for Publish. Publish and direct saves clear the submitted edits after they succeed.
- **Annotate mode** lets you leave design feedback on page elements, including elements managed in code. Design feedback has its own markers and can be copied as Markdown.

Press `P` while the toolbar is open to switch modes.

## Configuration

### Plugin Options

```ts
payloadVisualEditor({
  collections: {
    // Keys are collection slugs, values enable the plugin for that collection
    pages: true,
    posts: true,
  },
  // Set to true to disable the plugin without removing it from config
  disabled: false,
})
```

### VisualEditorToolbar Props

**Required:**

| Prop           | Type                                                                 | Description                                           |
| -------------- | -------------------------------------------------------------------- | ----------------------------------------------------- |
| `documentInfo` | `{ id: string \| number; collection: string; hasDrafts: boolean }`   | Payload CMS document metadata for the current page    |


**Optional:**

| Prop                 | Type                                           | Default     | Description                                                        |
| -------------------- | ---------------------------------------------- | ----------- | ------------------------------------------------------------------ |
| `className`          | `string`                                       | -           | Custom class applied to the toolbar container                      |
| `copyToClipboard`    | `boolean`                                      | `true`      | Copy markdown output to clipboard when copy button is clicked      |
| `endpoint`           | `string`                                       | -           | Reserved for annotation sync, coming soon                          |
| `sessionId`          | `string`                                       | -           | Reserved for annotation sessions, coming soon                      |
| `webhookUrl`         | `string`                                       | -           | Reserved for annotation webhooks, coming soon                      |
| `onAnnotationAdd`    | `(annotation: Annotation) => void`             | -           | Callback fired when an annotation is added                         |
| `onAnnotationDelete` | `(annotation: Annotation) => void`             | -           | Callback fired when an annotation is deleted                       |
| `onAnnotationUpdate` | `(annotation: Annotation) => void`             | -           | Callback fired when an annotation comment is edited                |
| `onAnnotationsClear` | `(annotations: Annotation[]) => void`          | -           | Callback fired when all annotations are cleared                    |
| `onCopy`             | `(markdown: string) => void`                   | -           | Callback fired when copy button is clicked                         |
| `onSubmit`           | `(output: string, annotations: Annotation[]) => void` | -    | Called when content edits are submitted to Payload                 |
| `onSessionCreated`   | `(sessionId: string) => void`                  | -           | Reserved for annotation sessions, coming soon                      |

## How It Works

On a read with `context: { contentSourceMap: true }`, the plugin walks the schema and copies the document, groups, named tabs, blocks, and array rows. Each copy carries a serializable `__payloadVisualEditor` property with paths for its own text, textarea, and rich text fields. The existing `_sourceMap` and `createEditableAttrs(sourceMap)(path)` API remain available.

For example, `editable(feature, 'title')` can return `{ 'data-payload-path': 'layout.1.features.0.title' }`. The toolbar uses this path to locate the field. Rich text also receives `data-payload-rich-text` with the serialized Lexical value.

If a schema already defines `__payloadVisualEditor`, the plugin preserves that field and skips adding metadata to that object. Use the path-based helper for that object.

The plugin strips its metadata before writes. It leaves JSON and Lexical contents untouched. The mutation endpoint checks each path against the stored document and schema independently of preview metadata.

## Contributing

Clone the repo and install dependencies:

```bash
git clone https://github.com/<your-org>/payloadcms-visual-editor
cd payloadcms-visual-editor
pnpm install
```

Set up the dev environment:

```bash
cp dev/.env.example dev/.env
# Update DATABASE_URL and PAYLOAD_SECRET in dev/.env
```

Start the dev server:

```bash
pnpm dev
```

Visit [http://localhost:3000](http://localhost:3000) to see the demo app.

### Testing & Linting

```bash
pnpm test        # Run unit, integration and E2E tests
pnpm test:unit   # Unit tests only
pnpm test:int    # Integration tests only
pnpm test:e2e    # E2E tests only
pnpm lint        # Lint source files
pnpm lint:fix    # Auto-fix lint issues
pnpm typecheck   # Run TypeScript type checking
pnpm build       # Build the package
```

See the [release guide](RELEASING.md) for changesets, package checks and maintainer setup.

## Attribution

This plugin is based on [Agentation](https://github.com/benjitaylor/agentation) by [Benji Taylor](https://github.com/benjitaylor). The original project provides an annotation toolbar for visual feedback on web pages. This plugin adapts those concepts and integrates them with Payload CMS for inline content editing and draft-aware annotation workflows.

The dev server website design is based on [Tailark's Mist component kit](https://github.com/tailark/blocks) by [Méschac Irung](https://github.com/Meschacirung).

## License

[MIT](LICENSE)
