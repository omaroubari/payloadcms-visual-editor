# Component patterns

Each pattern names the **owner** to pass to `editable(owner, 'field')`. The owner is always the object Payload returned that holds the field directly.

## Which object owns a field

| Schema shape | Owner |
| --- | --- |
| Top-level field, or a field inside an unnamed tab, `row` or `collapsible` | the document (`page`) |
| Named `group` or named tab (`hero`, `meta`) | that object (`page.hero`) |
| `blocks` row | the block (`page.layout[i]`) |
| `array` row | the row (`block.items[i]`) |
| Link group from a `link()` / `linkGroup()` helper | the `link` object (`links[i].link`) |

## Block renderers

Spread each block into its component, then pass the props object as the owner:

```tsx
// RenderBlocks
{blocks.map((block, index) => {
  switch (block.blockType) {
    case 'features':
      return <FeaturesBlock {...block} key={block.id ?? index} />
  }
})}

// FeaturesBlock
export const FeaturesBlock = (block: FeaturesBlockType) => {
  const { features, header } = block
  return (
    <section>
      <RichText {...editable(block, 'header')} data={header} />
      {features.map((feature) => (
        <h3 key={feature.id} {...editable(feature, 'title')}>{feature.title}</h3>
      ))}
    </section>
  )
}
```

- **Extra props**: the renderer can add its own props to the spread, such as `disableInnerContainer`.
- **Destructured parameters**: when a component destructures its parameters (`({ heading, items }) =>`), change it to take the whole props object. The owner must be the props object, because the metadata rides on it.

## Heroes

`<RenderHero {...page.hero} />` passes the `hero` group through as props. Mark fields with `editable(hero, 'heading')`, where `hero` is the props object.

## Link labels

Link components take the link group as spread props, and they never spread it onto the anchor. Give the link component a `labelAttrs?: EditableAttrs` prop (the type comes from `payloadcms-visual-editor`). Spread `labelAttrs` onto the element that renders the label, for example `<Link {...labelAttrs} href={href}>{label}</Link>`. The caller passes the link group as the owner:

```tsx
{links.map(({ link }, i) => (
  <CMSLink key={i} {...link} labelAttrs={editable(link, 'label')} />
))}
<CMSLink {...supportLink} labelAttrs={supportLink ? editable(supportLink, 'label') : undefined} />
```

With the toolbar's default **Block page interactions** setting, clicking a marked link in Content edit mode opens the editor instead of navigating.

## Hidden and conditional content

- **Collapsed content**: an editor can only click a marker that is in the DOM. Keep collapsed content mounted in preview, for example with an accordion's `keepMounted` or `forceMount` prop. CSS-hidden content stays mounted.
- **Empty text fields**: components often skip empty values (`{subheading ? <p>…</p> : null}`). An empty field is still marked, because `editable` returns attributes for `''`. To let editors fill it in place, render the element in preview whenever `editable(...)` returns attributes.

## Marker placement

Put the marker on the element whose visible text is that field's value, and nothing else: a `<span>` inside a button, not the button with its icon. When markers nest, the toolbar uses the closest one to the click.

## Objects that can't carry metadata

`editable` reads metadata from the owner. Two kinds of owner have none:

- **Rebuilt objects**: the object was rebuilt from selected fields before it reached the component.
- **Schemas that declare `__payloadVisualEditor`**: the plugin leaves that object untouched.

In both cases, prefer passing the original object. If you can't, fall back to the path-based helper with the document's source map:

```tsx
import { createEditableAttrs } from 'payloadcms-visual-editor'

const attrs = createEditableAttrs(page._sourceMap as ContentSourceMap | undefined)
<h2 {...attrs(`layout.${index}.heading`)}>{heading}</h2>
```

Paths use dots and zero-based row indexes, counted from the document root.

**Done when** every component in the inventory passes an owner from the toolbar's document to `editable`, and each marked element shows the expected `data-payload-path` in preview.
