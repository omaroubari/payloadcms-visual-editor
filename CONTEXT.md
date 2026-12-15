# Payload Visual Editor — Ubiquitous Language & Context

## Domain

This is a **Payload CMS plugin** that adds inline visual editing to front-end pages. Authenticated users in draft/preview mode can click annotated DOM elements, edit their text content, and save or publish changes directly from the page.

## Key Terms

### Source Map
A flat `ContentSourceMap` mapping dot-notation Payload field paths to strings for `text` and `textarea`, or Lexical documents for `richText`. Built by `buildSourceMap()` from Payload field definitions and document data.

### Editable Attributes
HTML attributes produced by `editable(object, field)` or the path-based `createEditableAttrs(sourceMap)`. Mapped fields receive `data-payload-path`. Rich text wrappers also receive `data-payload-rich-text` with the serialized Lexical document. Unmapped paths receive no attributes.

### Payload Field Identification
`identifyPayloadField(element)` — walks up the DOM from a clicked element to find the nearest `[data-payload-path]` attribute, returning `{ name, path }`. Extracted to `src/utils/payload-field-identification.ts`.

### Patch
A `PayloadCMSPatch` is a `{ path, value }` pair. The client sends a dot-notation path and a string or Lexical document. The server parses untrusted entries before reading the document. It resolves each path against the collection schema and current document using `buildEditableFieldMap()`. Only that server-side map determines how a value is applied. For rich text, `mergeRichText()` copies editable text, formatting and custom URLs into the stored tree, preserving server-side references and metadata. Payload validates the resulting update and enforces access control.

### Save vs Publish
- **Save**: Persists changes as a draft update (only affects the draft version, published version unchanged).
- **Publish**: Sets `_status: 'published'` on the update, making changes live. Only available on draft-enabled collections.

### Annotation
Design feedback attached to a DOM element. It records the element's identity, bounding box, styles, and accessibility information.

### Content Edit
A queued replacement for a Payload field. It shares the annotation marker and element metadata but carries the field path and replacement string or Lexical document in `payloadCMS`. The toolbar stores content edits locally and removes submitted entries after a successful publish or direct save.

### Rich text preview
The standalone toolbar and rich text editor update a browser store keyed by field path. `RichText` from `payloadcms-visual-editor` and custom client renderers wrapped with `withVisualEditing` from `/client` subscribe through `useSyncExternalStore`. Only subscribers to the edited path receive changes. The current valid edit takes precedence over the queued edit. Closing the editor clears its temporary value, and unmounting the toolbar clears the queue in memory. Server rendering always uses the supplied document.

### Pending Annotation
Intermediate state during annotation creation, before the user submits a comment. The live DOM reference (`targetElement`) is stripped when finalized.

### buildAnnotation
Transforms a `PendingAnnotation` and an editable value into a finalized `Annotation`. The comment is a plain text summary. The structured value lives in `payloadCMS.value`.

### Auth & Preview Gating
Edits are only available to authenticated users who are in Payload's draft/preview mode. Outside preview, elements have no `data-payload-path` attributes and the toolbar doesn't mount.

## Architecture

```
Payload Query (context: { contentSourceMap: true })
  → afterRead builds _sourceMap and attaches serializable field paths to each preview object
  → editable(page, 'title') returns { 'data-payload-path': path } attrs
  → Spread on HTML elements: <h1 {...editable(page, 'title')}>
  → VisualEditorToolbar reads data-payload-path attributes
  → Click-to-edit creates PendingAnnotation with payloadCMS.path
  → buildAnnotation finalizes the annotation
  → Save/Publish sends patches to POST /api/payloadcms-visual-editor
```

## Test Structure

- **Unit tests**: Collocated with source (`src/utils/*.test.ts`)
- **Integration tests**: `tests/integration/`
- **E2E tests**: `tests/e2e/`

## Decisions

- `isAllowedEditablePath` and the `editablePaths` prop have been removed — field editability is determined by source map + auth/preview mode, not an allowlist.
- `localPreviewState.ts` is removed.
- `buildAnnotation` is a pure function (no `window`, no network, no sync metadata).
- `identifyPayloadField` extracted from toolbar to `src/utils/payload-field-identification.ts`.
