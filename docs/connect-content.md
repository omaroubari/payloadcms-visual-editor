# Connecting new content

For a site where `payloadcms-visual-editor` is already set up: a new block, field, component, collection or page route has been added and should become editable in preview. Read [README.md](README.md) first for how the plugin, markers and toolbar fit together.

## 1. List the new content

Find what changed (ask the user, or read `git diff` / recent commits) and list each new piece:

- **Blocks and fields**: new block configs, new fields on existing blocks or collections, and their `text`, `textarea` and `richText` fields at every depth.
- **Components**: the frontend components that render them, including where a block renderer switches on the new `blockType`.
- **Collections and routes**: any new collection the frontend renders, and any new route that fetches a document.

Plugin coverage follows the schema automatically: a new block or field inside a collection the plugin lists gets metadata with no config change. A new collection, or a new route, needs the next step.

**Done when** you've written down each new editable field with its owner object and the component that renders it, and marked each new collection or route.

## 2. New collection or route

Skip this step when step 1 found none.

- **New collection**: add its slug to the plugin's `collections` option and regenerate types. The plugin must stay last in `plugins` (see [setup.md](setup.md), step 3).
- **Each new route**: make its fetch a preview read (setup step 4) and mount the toolbar for its document (setup step 5). If the collection needs a draft-mode entry, see [draft-preview.md](draft-preview.md).

**Done when** the generated types include `_sourceMap?` on each new collection, and each new route passes `context: { contentSourceMap: draft }` and renders one toolbar gated on `draft && doc._sourceMap`.

## 3. Mark the fields

Follow [setup.md](setup.md), step 6, for each field on your list. Block renderers usually need the new `blockType` case to spread the block into its component (`<NewBlock {...block} />`) so the block keeps its metadata. See [component-patterns.md](component-patterns.md) for owners and [rich-text.md](rich-text.md) for `richText` fields.

**Done when** every field on your list renders through an element marked with `editable(...)` (or `RichText {...editable(...)}`), and the project typechecks.

## 4. Verify in the browser

Run the checks in [setup.md](setup.md), step 7, on a page that renders the new content. Make the edit round-trip cover one field from each new block or component, and run the public-page check on each new route.

**Done when** every new field shows its expected `data-payload-path` in preview, at least one field per new block or component completes the edit round-trip, and public pages carry no markers. If a check fails, see [troubleshooting.md](troubleshooting.md).
