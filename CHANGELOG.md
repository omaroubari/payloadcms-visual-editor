# payloadcms-visual-editor

## 0.2.0

### Minor Changes

- 8abc055: Ship integration docs in `docs/` that guide a coding agent or developer through first-time setup and through connecting new blocks, fields and collections later. The README's Quick Start is now a prompt to paste into a coding agent. A `payloadcms-visual-editing` skill in `skills/` points agents to the same docs.
- 3d5ef64: Edit text and textarea fields inside Payload blocks and array rows in preview. Use indexed paths such as `layout.1.features.0.title` with `createEditableAttrs` to save and publish changes to individual items.
- 8eb6d07: Use `editable(object, field)` to mark preview text and rich text without building indexed paths. Existing `createEditableAttrs` calls continue to work.

### Patch Changes

- 32cbe4c: Ship compiled CSS modules instead of Sass sources, so sites no longer need `sass` installed to build with the plugin. Remove the `engines.node` constraint that caused install warnings on Node versions older than 24.17.

## 0.1.0

### Minor Changes

- a0c44c6: Edit Payload Lexical rich text in preview, including block headers and nested array items. Format selected text, update custom links, and undo or redo edits while preserving embedded blocks and media.

  Use `RichText` from `payloadcms-visual-editor` or wrap an existing client renderer with `withVisualEditing` from `payloadcms-visual-editor/client`. Spread `editable(path)` on the renderer to see changes live with a standalone toolbar.
