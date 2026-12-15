# First-time setup

Wires the plugin, the preview reads, the toolbar and the field markers into a site that doesn't use `payloadcms-visual-editor` yet. Read [README.md](README.md) first for how the three pieces fit together.


## 1. Survey the site

Find:

- **Collections**: which collections the frontend renders, and for each one whether `versions.drafts` is enabled.
- **Routes and fetches**: the route file and the Local API call (`payload.find` / `findByID`, often wrapped in a helper such as `queryPageBySlug`) that loads each document.
- **Draft mode**: how the site enters draft mode. Look for a `draftMode().enable()` route such as `/next/preview`, and for `admin.preview` / `livePreview` in the collection configs.
- **Components**: every component that renders a `text`, `textarea` or `richText` field of those documents: heroes, block renderers, block components, link components, and rich text renderers.

The integration needs these constraints. Check them now:

- The frontend reads through Payload's **Local API**. REST and GraphQL can't pass `context`, so they never return metadata.
- The frontend is served from the **same origin** as Payload, with the API at the default `/api` route. The toolbar's endpoint path is fixed, and it sends cookies `same-origin`.
- Payload is `^3.82.1` and React is 19.

If a constraint fails, stop and report it to the user.

**Done when** you've written down an inventory. For each target collection it lists the slug, whether drafts are enabled, the route file, the fetch call, and every component that renders its editable fields. It also names the draft-mode entry, or notes that there isn't one.

## 2. Install

Install `payloadcms-visual-editor` with the project's package manager. `@payloadcms/richtext-lexical` is an optional peer dependency. The site needs it only if it renders `richText` fields.

**Done when** `payloadcms-visual-editor` is listed in `package.json` dependencies and the install finished without peer dependency errors.

## 3. Register the plugin

```ts
// payload.config.ts
import { payloadVisualEditor } from 'payloadcms-visual-editor'

plugins: [
  // ...other plugins first
  payloadVisualEditor({ collections: { pages: true, posts: true } }),
],
```

- **Order**: put it **last** in `plugins`. When the plugin runs, it records each collection's fields. Collections that don't exist yet are skipped silently. Fields that a later plugin adds, such as SEO `meta`, are never mapped.
- **Generated types**: the plugin adds a virtual `_sourceMap` JSON field, so regenerate types (`payload generate:types`, or the project's script for it).
- **Migrations and import map**: the virtual field has no database column, so it needs no migration. The plugin registers no admin components, so the import map needs no change.
- **Disabling**: `disabled: true` turns the plugin off but keeps the config shape.

**Done when** the generated types include `_sourceMap?` on each enabled collection's interface and the project typechecks.

## 4. Make the fetch a preview read

Pass the draft-mode flag into each fetch from the inventory:

```ts
const { isEnabled: draft } = await draftMode()
const result = await payload.find({
  collection: 'pages',
  context: { contentSourceMap: draft }, // must be boolean true to trigger
  draft,                                // only for draft-enabled collections
  where: { slug: { equals: slug } },
})
```

Set the flag only from trusted preview state. It exposes field paths and draft content. If a helper wraps the fetch (or caches it with `React.cache` or `unstable_cache`), thread `draft` through it and make it part of the cache key. If the site has no draft-mode entry, add one by following [draft-preview.md](draft-preview.md). Leave `locale: 'all'` reads as they are: they return no metadata by design.

**Done when** every fetch in the inventory passes `context: { contentSourceMap: draft }`. In draft mode `doc._sourceMap` is an object; on public requests it is `undefined`.

## 5. Mount the toolbar

Mount the toolbar in each route that renders an enabled collection:

```tsx
import { VisualEditorToolbar } from 'payloadcms-visual-editor/client'

{draft && page._sourceMap ? (
  <VisualEditorToolbar
    documentInfo={{ id: page.id, collection: 'pages', hasDrafts: true }}
    key={page.id}
  />
) : null}
```

- **`hasDrafts`**: must match the collection's `versions.drafts`. When it's `true`, the toolbar offers Save (as a draft) and Publish. When it's `false`, Save writes directly, and the server rejects Publish.
- **`key`**: `key={doc.id}` resets the queued edits when the editor navigates to another document.
- **Imports**: import the toolbar, `withVisualEditing` and `useRichTextPreview` from `payloadcms-visual-editor/client`. Import `editable`, `RichText` and `createEditableAttrs` from the package root.

**Done when** each route renders exactly one toolbar for the document it displays, gated on `draft && doc._sourceMap`.

## 6. Mark the fields

Spread `editable(owner, 'field')` onto the element that renders the field's text:

```tsx
<h1 {...editable(page.hero, 'heading')}>{page.hero.heading}</h1>
{block.features.map((feature) => (
  <h3 key={feature.id} {...editable(feature, 'title')}>{feature.title}</h3>
))}
```

The paths come from the owner's metadata, so you never build indexed paths like `layout.2.features.0.title`. Keep the owner intact on its way to the component:

- **Passing the owner**: spreading it as props (`<Block {...block} />`) or passing it whole keeps the metadata. Read it in the component with `(block: BlockType) => { const { header } = block; ... }`. Rebuilding an object from selected fields, such as `{ title, description }`, drops the metadata.
- **DOM elements**: give each element only the props it needs (`href`, `label`). Spreading a Payload object onto a DOM element puts `__payloadVisualEditor` on it as an invalid attribute.
- **Which owner**: mark only owners from the document passed to the toolbar. Populated relationship documents are other documents. A save always targets the toolbar's `documentInfo`.
- **Display order**: filtering, sorting or slicing rows is fine, because each row keeps its own path.

Read the guide for each branch your inventory contains:

- **Rich text**: `richText` fields need the package's `RichText` or a wrapped renderer. See [rich-text.md](rich-text.md).
- **Components**: block renderers, heroes, link labels, collapsed or hidden content, and objects that can't carry metadata. See [component-patterns.md](component-patterns.md).

**Done when** every `text`, `textarea` and `richText` field in the inventory renders through an element marked with `editable(...)` (or `RichText {...editable(...)}`), and the project typechecks. TypeScript checks the field argument against the owner's keys.

## 7. Verify in the browser

Log in to the admin, then open a document through its draft-mode entry. Check each item:

1. **Markers**: `document.querySelectorAll('[data-payload-path]')` returns one element per rendered editable field. Each path matches the field's location in the document, such as `title`, `hero.heading`, `layout.0.header`, or `layout.1.features.0.title`.
2. **Toolbar**: the launcher appears at the bottom of the viewport. `Cmd/Ctrl+Shift+F` toggles it, and `P` switches between Content edit and Annotate.
3. **Edit round-trip**: in Content edit mode, click a marked text field. Change it, choose **Apply changes**, then **Save**. The page reloads showing the new value, and the admin shows it on the draft version. Repeat the round-trip for one rich text field and for one field inside a block or array row.
4. **Public page**: exit draft mode and load the same URL. The HTML contains no `data-payload-path`, no `__payloadVisualEditor`, and no toolbar.

**Done when** all four checks pass for every route in the inventory. If one fails, see [troubleshooting.md](troubleshooting.md).
