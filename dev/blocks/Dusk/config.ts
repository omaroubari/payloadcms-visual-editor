import type { Block, Field } from 'payload'

import { itemRichText } from '@/fields/itemRichText'
import { link } from '@/fields/link'

const text = (name: string): Field => ({ name, type: 'text', required: true })
const header: Field = { name: 'header', type: 'richText', required: true }
const items = (fields: Field[], maxRows: number): Field => ({
  name: 'items',
  type: 'array',
  fields,
  maxRows,
  minRows: 1,
  required: true,
})

export const Workspace: Block = {
  slug: 'workspace',
  fields: [
    header,
    { name: 'media', type: 'upload', relationTo: 'media' },
    text('description'),
    items([itemRichText()], 2),
  ],
  interfaceName: 'WorkspaceBlock',
}
export const Integrations: Block = {
  slug: 'integrations',
  fields: [header, items([text('title'), text('description')], 4)],
  interfaceName: 'IntegrationsBlock',
}
export const Stats: Block = {
  slug: 'stats',
  fields: [
    header,
    { name: 'description', type: 'textarea', required: true },
    items([text('value'), text('label')], 3),
  ],
  interfaceName: 'StatsBlock',
}
export const Pipeline: Block = {
  slug: 'pipeline',
  fields: [
    header,
    ...['activity', 'conversation', 'health'].map((name) => ({
      name,
      type: 'richText' as const,
      required: true,
    })),
    text('value'),
    text('label'),
  ],
  interfaceName: 'PipelineBlock',
}
export const Pricing: Block = {
  slug: 'pricing',
  fields: [
    header,
    items(
      [
        text('name'),
        text('description'),
        text('price'),
        {
          name: 'benefits',
          type: 'textarea',
          admin: { description: 'One benefit per line' },
          required: true,
        },
        link(),
      ],
      4,
    ),
  ],
  interfaceName: 'PricingBlock',
}
export const Footer: Block = {
  slug: 'footer',
  fields: [
    text('copyright'),
    items(
      [
        text('heading'),
        { name: 'links', type: 'array', fields: [link()], minRows: 1, required: true },
      ],
      4,
    ),
  ],
  interfaceName: 'FooterBlock',
}

export const LogoCloud: Block = {
  slug: 'logoCloud',
  fields: [text('caption')],
  interfaceName: 'LogoCloudBlock',
}
