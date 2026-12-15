# Integrating payloadcms-visual-editor

These docs guide a coding agent (or a developer) through connecting a Payload CMS + Next.js site to `payloadcms-visual-editor`, from first-time setup through wiring new blocks, fields and collections as the site grows.

## How it works

A logged-in editor clicks text on a draft-preview page, edits it in place, and saves or publishes through Payload. Three pieces make that work:

1. **Plugin**: decorates a **preview read** (a Local API read with `context: { contentSourceMap: true }`) with editing metadata. Every group, named tab, block, and array row in the returned document gets a `__payloadVisualEditor` property that maps its own field names to full Payload paths. Only collections listed in the plugin's `collections` option are decorated.
2. **Markers**: `editable(owner, 'field')` turns that metadata into `data-payload-path` attributes on the element rendering the field. The **owner** is the object that holds the field, exactly as Payload returned it: the document, `page.hero`, a block, an array row, or a `link` group.
3. **Toolbar**: `<VisualEditorToolbar>` finds the markers, edits them, and POSTs patches to `/api/payloadcms-visual-editor` with the editor's Payload session cookie.

On ordinary reads there is no metadata. `editable()` returns `{}` and the toolbar isn't mounted, so the same components serve the public site unchanged.

Editable field types are `text`, `textarea` and `richText`, at any depth inside groups, tabs, rows, collapsibles, arrays and blocks. Other fields (relationships, uploads, selects, numbers, JSON, blocks embedded inside Lexical) stay editable only in the admin panel.

## Pick your path

Check the site's current state first:

- `payloadVisualEditor(...)` in the `plugins` array of `payload.config.ts`, and the slugs in its `collections` option.
- Routes that mount `VisualEditorToolbar` (search for the import from `payloadcms-visual-editor/client`).

Then follow one path:

| State | Path |
| --- | --- |
| The plugin isn't registered | [setup.md](setup.md): full first-time setup. |
| The plugin is registered, and the new content lives in a collection it already lists | [connect-content.md](connect-content.md): mark the new blocks, fields or components. |
| The plugin is registered, but the new content is a collection or route it doesn't cover yet | [connect-content.md](connect-content.md): its "New collection or route" section enables it first. |

## Reference

Reach for these from either path when the content calls for them:

- [rich-text.md](rich-text.md): rendering `richText` fields so they're editable.
- [component-patterns.md](component-patterns.md): which object to pass to `editable()`, block renderers, heroes, link labels, hidden content.
- [draft-preview.md](draft-preview.md): adding a draft-mode entry when the site has none.
- [troubleshooting.md](troubleshooting.md): fixes, organised by which verification check failed.
