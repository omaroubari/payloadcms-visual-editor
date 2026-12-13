import type { ComponentProps } from 'react'

import { RichText as PayloadRichText } from '@payloadcms/richtext-lexical/react'

import type { EditableAttrs } from '../../utilities.js'

import { PayloadPreview } from './payload-preview.js'

export type RichTextProps = ComponentProps<typeof PayloadRichText> & EditableAttrs

export function RichText({
  'data-payload-path': path,
  'data-payload-rich-text': serialized,
  ...props
}: RichTextProps) {
  if (!path || !serialized) {
    return <PayloadRichText {...props} />
  }
  if (!props.data) {
    return null
  }

  return (
    <div
      className={props.disableContainer ? undefined : (props.className ?? 'payload-richtext')}
      data-payload-path={path}
      data-payload-rich-text={serialized}
    >
      <PayloadPreview {...props} path={path} />
    </div>
  )
}
