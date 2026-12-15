import type { ContentSourceMap } from './utils/source-map.js'

import { readMetadata } from './utils/editing-metadata.js'
import { isRichTextValue } from './utils/rich-text.js'

export type EditableAttrs = {
  'data-payload-path'?: string
  'data-payload-rich-text'?: string
}

function attributes(path: string, value: unknown): EditableAttrs {
  if (isRichTextValue(value)) {
    return {
      'data-payload-path': path,
      'data-payload-rich-text': JSON.stringify(value),
    }
  }
  return typeof value === 'string' ? { 'data-payload-path': path } : {}
}

/**
 * Spread onto the element rendering a field from a preview object.
 * Ordinary reads and fields outside the editable schema return no attributes.
 */
export function editable<T extends object>(object: T, field: keyof T & string): EditableAttrs {
  const paths = readMetadata(object)?.paths
  if (!paths || !Object.hasOwn(paths, field) || !Object.hasOwn(object, field)) {
    return {}
  }
  const path = paths[field]
  return typeof path === 'string' && path ? attributes(path, object[field]) : {}
}

export function createEditableAttrs(sourceMap?: ContentSourceMap) {
  return (path: string): EditableAttrs =>
    sourceMap && Object.hasOwn(sourceMap, path) ? attributes(path, sourceMap[path]) : {}
}
