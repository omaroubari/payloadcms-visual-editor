# payloadcms-visual-editor

## 0.1.0

### Minor Changes

- a0c44c6: Edit Payload Lexical rich text in preview, including block headers and nested array items. Format selected text, update custom links, and undo or redo edits while preserving embedded blocks and media.

  Use `RichText` from `payloadcms-visual-editor` or wrap an existing client renderer with `withVisualEditing` from `payloadcms-visual-editor/client`. Spread `editable(path)` on the renderer to see changes live with a standalone toolbar.
