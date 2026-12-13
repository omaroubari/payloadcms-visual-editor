import type { Block } from 'payload'

import { BlocksFeature, lexicalEditor } from '@payloadcms/richtext-lexical'

export const Content: Block = {
  slug: 'content',
  fields: [
    {
      name: 'eyebrow',
      type: 'text',
    },
    {
      name: 'header',
      type: 'richText',
      required: true,
    },
    {
      name: 'items',
      type: 'array',
      admin: {
        initCollapsed: true,
      },
      fields: [
        {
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
        },
        {
          name: 'illustration',
          type: 'select',
          defaultValue: 'code',
          options: [
            {
              label: 'Code Illustration',
              value: 'code',
            },
            {
              label: 'Schedule Illustration',
              value: 'schedule',
            },
          ],
          required: true,
        },
      ],
      maxRows: 6,
      minRows: 1,
      required: true,
    },
  ],
  interfaceName: 'ContentSectionBlock',
}
