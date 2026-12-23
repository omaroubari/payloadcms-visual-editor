import type { Field } from 'payload'

import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
export const itemRichText = (): Field => ({
  name: 'richText',
  type: 'richText',
  editor: lexicalEditor({
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      BlocksFeature({
        blocks: [
          {
            slug: 'callout',
            fields: [{ name: 'message', type: 'text', required: true }],
          },
        ],
      }),
    ],
  }),
  required: true,
})
