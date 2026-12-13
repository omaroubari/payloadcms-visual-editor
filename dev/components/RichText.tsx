'use client'

import type { ContentSectionBlock } from '@/payload-types'
import type { DefaultNodeTypes, SerializedBlockNode } from '@payloadcms/richtext-lexical'

import { cn } from '@/lib/utils'
import { type JSXConvertersFunction, LinkJSXConverter } from '@payloadcms/richtext-lexical/react'
import { RichText as EditableRichText, type RichTextProps } from 'payload-visual-editor/rsc'

type CalloutNode = SerializedBlockNode<{ blockType: 'callout'; message: string }>

const richTextConverters: JSXConvertersFunction<CalloutNode | DefaultNodeTypes> = ({
  defaultConverters,
}) => ({
  ...defaultConverters,
  ...LinkJSXConverter({
    internalDocToHref: ({ linkNode }) => {
      const doc = linkNode.fields.doc
      if (typeof doc?.value !== 'object' || typeof doc.value.slug !== 'string') {
        return '#'
      }

      const { slug } = doc.value
      return doc.relationTo === 'posts' ? `/posts/${slug}` : `/${slug}`
    },
  }),
  blocks: {
    callout: ({ node }) => (
      <aside className="bg-background rounded-lg border px-4 py-2 text-sm">
        {node.fields.message}
      </aside>
    ),
  },
})

type Props = { data?: ContentSectionBlock['header'] | null } & Omit<RichTextProps, 'data'>

export function RichText({ className, data, ...props }: Props) {
  if (!data || (!props['data-payload-path'] && !data.root.children.length)) {
    return null
  }

  return (
    <EditableRichText
      converters={richTextConverters}
      {...props}
      className={cn(
        '[&_a]:underline [&_h2]:text-balance [&_h2]:text-4xl [&_h2]:font-semibold [&_h3]:text-xl [&_h3]:font-semibold [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc [&_p]:text-muted-foreground [&_p]:text-lg [&_p:not(:first-child)]:mt-4',
        className,
      )}
      data={data}
    />
  )
}
