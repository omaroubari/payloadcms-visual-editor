import type { Page, Post } from '@/payload-types'
import type { ButtonProps } from 'dev/components/ui/button'
import type { EditableAttrs } from 'payloadcms-visual-editor'

import { Button } from 'dev/components/ui/button'
import { cn } from 'dev/lib/utils'
import Link from 'next/link'

type CMSLinkType = {
  appearance?: 'inline' | ButtonProps['variant']
  children?: React.ReactNode
  className?: string
  label?: null | string
  labelAttrs?: EditableAttrs
  newTab?: boolean | null
  reference?: {
    relationTo: 'pages' | 'posts'
    value: number | Page | Post | string
  } | null
  size?: ButtonProps['size'] | null
  type?: 'custom' | 'reference' | null
  url?: null | string
}

export const CMSLink = (props: CMSLinkType) => {
  const {
    type,
    appearance = 'inline',
    children,
    className,
    label,
    labelAttrs,
    newTab,
    reference,
    size: sizeFromProps,
    url,
  } = props

  const referencedDocument = typeof reference?.value === 'object' ? reference.value : undefined
  const referencedSlug =
    referencedDocument && 'slug' in referencedDocument ? referencedDocument.slug : undefined

  const href =
    type === 'reference' && referencedSlug
      ? `${reference?.relationTo !== 'pages' ? `/${reference?.relationTo}` : ''}/${referencedSlug}`
      : url

  if (!href) {
    return null
  }

  const size = appearance === 'link' ? 'default' : sizeFromProps
  const newTabProps = newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {}

  const variant = appearance === 'outline' ? 'outline' : 'default'
  const isExternal = /^(https?:|mailto:|tel:)/.test(href)

  if (isExternal) {
    return (
      <Button
        className={cn(className)}
        nativeButton={false}
        render={
          <a {...labelAttrs} href={href} {...newTabProps}>
            {label}
          </a>
        }
        size={size}
        variant={variant}
      />
    )
  }

  /* Ensure we don't break any styles set by richText */
  if (appearance === 'inline') {
    return (
      <Link {...labelAttrs} className={cn(className)} href={href || url || ''} {...newTabProps}>
        {label}
        {children}
      </Link>
    )
  }

  return (
    <Button
      className={cn(className)}
      nativeButton={false}
      render={<Link {...labelAttrs} href={href} />}
      size={size}
      variant={variant}
    >
      {label}
    </Button>
  )
}
