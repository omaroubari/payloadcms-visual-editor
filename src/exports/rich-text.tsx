import { lazy } from 'react'

import type { RichTextProps } from '../components/rich-text-editor/rich-text.js'

// Payload loads the root entry in config files and CLI commands too.
// Keep the optional Lexical renderer out of that import path.
const Renderer = lazy(async () => {
  const { RichText } = await import('../components/rich-text-editor/rich-text.js')
  return { default: RichText }
})

export type { RichTextProps }

export function RichText(props: RichTextProps) {
  return <Renderer {...props} />
}
