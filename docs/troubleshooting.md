# Troubleshooting

Find the first check in step 7 of [setup.md](setup.md) that failed, then go to its section below.

## The toolbar doesn't appear

- **`_sourceMap` is `undefined` in draft mode**: start with the read itself.
  - `context.contentSourceMap` must be the boolean `true`.
  - The read must go through the Local API. REST and GraphQL can't pass `context`.
  - The collection slug must be a key in the plugin's `collections` option.
  - The collection must exist in `config.collections` before `payloadVisualEditor` runs, so move the plugin last.
  - `disabled: true` stops all decoration.
- **Draft mode is off**: check `(await draftMode()).isEnabled` in the route. Enter draft mode through the preview route while logged in.
- **The toolbar is mounted but hidden**: open it with `Cmd/Ctrl+Shift+F`, or with the launcher at the bottom of the viewport.

## Fields are missing markers

- **The owner was rebuilt or destructured upstream**: log `Object.keys(owner)` in the component. A preview owner includes `__payloadVisualEditor`. Trace the object back to the fetch and keep the original object or a props spread of it.
- **The field type isn't editable**: only `text`, `textarea` and `richText` get paths. Fields inside populated relationships belong to the related document.
- **A later plugin added the field**: the plugin records fields when it runs. Fields that a later plugin adds (for example SEO `meta`) are only mapped when `payloadVisualEditor` comes after that plugin.
- **The value is missing**: a field with a `null` or absent value has no path. An empty string still gets one.
- **The schema declares `__payloadVisualEditor`**: that object gets no metadata. Use `createEditableAttrs(doc._sourceMap)` (see [component-patterns.md](component-patterns.md)).
- **The read uses `locale: 'all'`**: it never returns metadata. Read a single locale.

## Clicking a marked element does nothing

- **Wrong mode**: the toolbar must be in Content edit mode. `P` switches modes.
- **Not clickable**: the element is covered by an overlay or has `pointer-events: none`. Move the marker to the element that receives the click.
- **Malformed rich text marker**: `data-payload-rich-text` must parse to a Lexical value. Render it from `editable(...)` rather than building it by hand.

## Save or Publish fails

The toolbar shows the server's message. The endpoint returns:

| Status / message | Cause |
| --- | --- |
| `401 Unauthorized` | No Payload session cookie reached `/api/payloadcms-visual-editor`. The frontend must share an origin with Payload, and the editor must be logged in. |
| `Collection is not enabled for visual editing` | `documentInfo.collection` isn't one of the plugin's collections. |
| `Publish is only available for draft-enabled collections` | `hasDrafts: true` on a collection without `versions.drafts`. Make `hasDrafts` match. |
| Field validation message with a `path` | Payload rejected the new value (for example `required` or `maxLength`). Nothing in the batch is saved. Fix the flagged field and save again. |
| 404 on the endpoint | The site serves the Payload API somewhere other than `/api`. The toolbar's endpoint path is fixed, so this layout isn't supported. |
| Access error | The user lacks `update` access to the document. The endpoint enforces collection access control (`overrideAccess: false`). |

## The build fails on `.module.scss` imports

The package ships its toolbar styles as SCSS modules, and the consuming Next.js app compiles them. If the build reports that Sass is missing, add `sass` as a dev dependency.

## RichText errors only in preview

"Functions cannot be passed directly to Client Components" means function-valued `converters` cross into the client preview renderer. Move them into a `'use client'` wrapper (see [rich-text.md](rich-text.md)).

## The page shows old content after Save

The toolbar reloads the page after a successful save. If the reload still shows old content, the draft read is cached. Make the route dynamic in draft mode (calling `draftMode()` does this), and make sure any cached fetch helper includes `draft` in its key.

## Localized sites

The save request carries no locale parameter. On a localized collection, check which locale a save writes to before you hand the integration over, and report the result to the user.
