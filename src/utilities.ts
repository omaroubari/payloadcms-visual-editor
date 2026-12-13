import type { ContentSourceMap } from './utils/source-map.js'

import { isRichTextValue } from './utils/rich-text.js'

export type EditableAttrs = {
  'data-payload-path'?: string
  'data-payload-rich-text'?: string
}

export function createEditableAttrs(sourceMap?: ContentSourceMap) {
  return (path: string): EditableAttrs => {
    if (!sourceMap || !Object.prototype.hasOwnProperty.call(sourceMap, path)) {
      return {}
    }

    const value = sourceMap[path]

    if (isRichTextValue(value)) {
      return {
        'data-payload-path': path,
        'data-payload-rich-text': JSON.stringify(value),
      }
    }

    return { 'data-payload-path': path }
  }
}
