import type { Block } from 'payload'

import { itemRichText } from '@/fields/itemRichText'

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
        itemRichText(),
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
