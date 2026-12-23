# Payload Visual Editor

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Edit CMS content directly on your live pages. Annotate everything else.

**Payload Visual Editor** eliminates the round-trip between your frontend and the admin panel. Content editors click and edit text fields right where they appear on the page. For layout, styling, and components, switch to Annotate mode to leave visual feedback and copy it as Markdown.

## Features

- **Inline Content Editing** — Edit text, textarea, and Lexical rich text fields in preview, then save a draft or publish from the toolbar.
- **Visual Annotation Mode** — Place numbered markers anywhere on the page — perfect for elements that live in code rather than your CMS
- **Feedback Export** — Copy annotations as Markdown. MCP and webhooks are coming soon.
- **Draft-Aware** — Save drafts and publish from the toolbar on draft-enabled collections, or save directly on collections without drafts
- **React Component Detection** — Annotate with React component paths in development mode
- **Draggable & Customizable** — Repositionable toolbar, dark/light theme, 7 marker colors, keyboard shortcuts (`Cmd+Shift+F` to toggle)
- **Per-Collection Configuration** — Enable or disable editing per Payload collection

## Demo
https://github.com/user-attachments/assets/ba338fb2-cd1d-482b-b476-0061cffa21bf

## Installation

```bash
npm install payloadcms-visual-editor
# or
pnpm add payloadcms-visual-editor
# or
yarn add payloadcms-visual-editor
```

### Requirements

- Payload CMS `^3.82.1` and React 19
- A Next.js frontend that reads through Payload's Local API, served from the same origin as Payload with the API at `/api`
- A preview entry for editors, usually Next.js [draft mode](https://nextjs.org/docs/app/guides/draft-mode)

> **Note:** Pass `contentSourceMap: true` in the query `context` only for preview requests. That is what turns on editing metadata, so public visitors never get it.
>
> [Payload drafts](https://payloadcms.com/docs/versions/drafts) are optional. On draft-enabled collections the toolbar offers **Save draft** and **Publish**. On collections without drafts it offers a single **Save** that writes straight to the live document.

## Quick Start

Install the package, then paste this prompt into your coding agent. It sets up the plugin on a new site, and connects new blocks, fields and collections on a site that's already set up:

```text
Set up payloadcms-visual-editor in this Payload CMS site, or connect new content to it if it's already set up.
Install the package if needed, then read node_modules/payloadcms-visual-editor/docs/README.md and follow it.
If you can't install yet, read https://raw.githubusercontent.com/omaroubari/payloadcms-visual-editor/main/docs/README.md instead.
```

**Or install the skill** so your agent picks it up on its own, and you can run `/payloadcms-visual-editing` whenever you add new content. Copy `node_modules/payloadcms-visual-editor/skills/payloadcms-visual-editing` into your project's `.claude/skills/` (or `.agents/skills/`).

To set it up by hand, follow [docs/setup.md](docs/setup.md).

## Documentation

- [How it works and which path to follow](docs/README.md)
- [First-time setup](docs/setup.md)
- [Connecting new blocks, fields and collections](docs/connect-content.md)
- [Rich text fields](docs/rich-text.md)
- [Component patterns](docs/component-patterns.md): which object to pass to `editable()`, blocks, heroes, link labels
- [Adding a draft preview route](docs/draft-preview.md)
- [Troubleshooting](docs/troubleshooting.md)

## Editing Content

Open a draft page on your frontend and activate the toolbar at the bottom of the viewport.

- **Content edit mode** lets you stage replacements for Payload fields. Save on a draft-enabled collection keeps the edits queued for Publish. Publish and direct saves clear the submitted edits after they succeed.
- **Annotate mode** lets you leave design feedback on page elements, including elements managed in code. Design feedback has its own markers and can be copied as Markdown.

Press `P` while the toolbar is open to switch modes.

Select words within a text segment to format them, or place the caret inside a segment to format the whole segment. Use Cmd or Ctrl with B, I, or U for bold, italic, or underline. Cmd/Ctrl+Z undoes an edit, Shift+Cmd/Ctrl+Z redoes it, and Cmd/Ctrl+Enter applies changes.

Edit link labels inline and custom URLs below the text. Internal link destinations, uploads, embedded blocks, and custom nodes stay intact. Use Payload's admin editor to restructure the document or replace embeds.

Choose **Apply changes** to stage the edit, then **Save** or **Publish** in the toolbar. With live preview enabled, typing, formatting, undo, and redo update the page immediately. Cancel restores the previous staged edit or the original field. Invalid link destinations stay out of the preview.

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

On first startup, the demo seeds the Tailark Dusk homepage. Later starts preserve edits. Run `pnpm seed` from the project root to replace the Home hero and layout and publish the seeded page again. This uses the database configured in `dev/.env`. An authenticated `POST /next/seed` performs the same reset.

If you already have a SQLite demo database from before the block conversion, run `node dev/scripts/migrate-block-rich-text.mjs` with Node 24 before starting the dev server. The script backs up the database and converts the existing block and item copy in both pages and page versions. Fresh demo databases use the new fields automatically.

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

### Releasing

1. For a user-visible change, run `pnpm exec changeset` and commit the generated file with your PR.
2. After merge, the bot opens a **Version Packages** PR. Merging it (keep the default merge message) builds, checks and publishes to npm with provenance, then creates the `v<version>` GitHub release.
3. If a publish fails, fix the cause and run `gh workflow run release.yml --ref main` to publish the version on `main`.

To check the package locally: `pnpm build && pnpm check:package` (writes `artifacts/package.tgz`).

Publishing uses npm trusted publishing from `release.yml` with the GitHub environment `npm`, so no npm token is needed.

## Attribution

This plugin is based on [Agentation](https://github.com/benjitaylor/agentation) by [Benji Taylor](https://github.com/benjitaylor). The original project provides an annotation toolbar for visual feedback on web pages. This plugin adapts those concepts and integrates them with Payload CMS for inline content editing and draft-aware annotation workflows.

The demo homepage adapts [Tailark’s Dusk Landing 7](https://tailark.com/pages/dusk/dusk/landing/seven?fullscreen=true) by [Méschac Irung](https://github.com/Meschacirung) into editable Payload blocks. The [original Tailark components](https://github.com/tailark/blocks) are available under the [MIT license](dev/blocks/Dusk/LICENSE.md).

## License

[MIT](LICENSE)
