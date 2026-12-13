'use client'

import type { ComponentType } from 'react'

import type { EditableAttrs } from '../../utilities.js'
import type { RichTextValue } from '../../utils/rich-text.js'

import { useRichTextPreview } from './preview.js'

/** Adapt a client renderer once, even if it doesn't forward DOM attributes. */
export function withVisualEditing<Props extends { data?: null | RichTextValue }>(
  Renderer: ComponentType<Props>,
) {
  function Preview({
    original,
    path,
    props,
  }: {
    original: RichTextValue
    path: string
    props: Props
  }) {
    const data = useRichTextPreview(path, original)
    return <Renderer {...props} data={data} />
  }

  return function EditableRichText({
    'data-payload-path': path,
    'data-payload-rich-text': serialized,
    ...props
  }: EditableAttrs & Props) {
    if (!path || !serialized || !props.data) {
      return <Renderer {...(props as Props)} />
    }

    return (
      <div data-payload-path={path} data-payload-rich-text={serialized}>
        <Preview original={props.data} path={path} props={props as Props} />
      </div>
    )
  }
}
