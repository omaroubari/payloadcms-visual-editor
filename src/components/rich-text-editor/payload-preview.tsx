'use client'

import type { ComponentProps } from 'react'

import { RichText as PayloadRichText } from '@payloadcms/richtext-lexical/react'

import { useRichTextPreview } from './preview.js'

export function PayloadPreview({
  path,
  ...props
}: { path: string } & ComponentProps<typeof PayloadRichText>) {
  const data = useRichTextPreview(path, props.data)
  if (!data.root.children.length) {
    return <span>Add rich text</span>
  }
  return <PayloadRichText {...props} data={data} disableContainer />
}
