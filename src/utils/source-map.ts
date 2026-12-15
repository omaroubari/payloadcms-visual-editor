import type { Field } from 'payload'

import type { EditableValue } from '../types.js'
import type { RichTextValue } from './rich-text.js'

import { type EditingMetadata, metadataKey, readMetadata } from './editing-metadata.js'
import { isRichTextValue } from './rich-text.js'

export type ContentSourceMap = Record<string, EditableValue>

export type EditableField =
  | { type: 'richText'; value: RichTextValue }
  | { type: 'text' | 'textarea'; value: string }

export type EditableFieldMap = Record<string, EditableField>

// =============================================================================
// PayloadCMS Content Source Map Utilities
//
// This module provides utilities for creating a source map given a PayloadCMS
// document data and its collection's fields.
// =============================================================================

/**
 * Type guard to check if a value is a plain object (not an array or null).
 * @param value - The value to check
 * @returns True if value is a plain object
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && !Array.isArray(value) && typeof value === 'object'
}

/**
 * Gets a named property value from a source object.
 * @param source - The source object to read from
 * @param name - The property name to retrieve
 * @returns The property value or undefined if source is not a valid record
 */
function getNamedValue(source: unknown, name: string): unknown {
  if (!isRecord(source) || !Object.hasOwn(source, name)) {
    return undefined
  }

  return source[name]
}

/**
 * Appends a path segment to an existing path string.
 * @param path - The existing path (can be empty string)
 * @param segment - The segment to append
 * @returns The combined path with segment separated by dot
 */
function appendPath(path: string, segment: string): string {
  return path ? `${path}.${segment}` : segment
}

type Traversal =
  | { fieldMap: EditableFieldMap; mode: 'map' }
  | { mode: 'preview'; sourceMap: ContentSourceMap }
  | { mode: 'strip' }

// Only copy schema containers. JSON, populated relationships and Lexical trees
// are opaque values and must never be decorated or recursively cleaned.
function walkObject(fields: Field[], source: unknown, path: string, traversal: Traversal): unknown {
  if (!isRecord(source)) {
    return source
  }

  const result = traversal.mode === 'map' ? source : { ...source }
  const metadata: EditingMetadata | undefined =
    traversal.mode === 'preview' ? { paths: {}, version: 1 } : undefined
  let hasMetadataField = false

  function addField(name: string, field: EditableField) {
    const fullPath = appendPath(path, name)
    if (traversal.mode === 'map') {
      traversal.fieldMap[fullPath] = field
    } else if (traversal.mode === 'preview') {
      traversal.sourceMap[fullPath] = field.value
      if (metadata) {
        metadata.paths[name] = fullPath
      }
    }
  }

  function visitGroup(name: string | undefined, children: Field[]) {
    if (name === metadataKey) {
      hasMetadataField = true
    }
    if (!name) {
      visit(children)
    } else if (Object.hasOwn(result, name)) {
      const child = walkObject(children, result[name], appendPath(path, name), traversal)
      if (traversal.mode !== 'map') {
        result[name] = child
      }
    }
  }

  // Layout-only fields share their parent's paths and metadata.
  function visit(fields: Field[]) {
    for (const field of fields) {
      if ('name' in field && field.name === metadataKey) {
        hasMetadataField = true
      }
      switch (field.type) {
        case 'array':
        case 'blocks': {
          const rows = getNamedValue(result, field.name)
          if (!Array.isArray(rows)) {
            break
          }
          const visitRow = (row: unknown, index: number) => {
            const children =
              field.type === 'array'
                ? field.fields
                : field.blocks.find((block) => block.slug === getNamedValue(row, 'blockType'))
                    ?.fields
            return children
              ? walkObject(children, row, appendPath(path, `${field.name}.${index}`), traversal)
              : row
          }
          if (traversal.mode === 'map') {
            rows.forEach(visitRow)
          } else {
            result[field.name] = rows.map(visitRow)
          }
          break
        }
        case 'collapsible':
        case 'row':
          visit(field.fields)
          break
        case 'group':
          visitGroup('name' in field ? field.name : undefined, field.fields)
          break
        case 'richText':
        case 'text':
        case 'textarea': {
          if (traversal.mode === 'strip') {
            break
          }
          const value = getNamedValue(result, field.name)
          if (field.type === 'richText') {
            if (isRichTextValue(value)) {
              addField(field.name, { type: field.type, value })
            }
          } else if (typeof value === 'string') {
            addField(field.name, { type: field.type, value })
          }
          break
        }
        case 'tabs':
          for (const tab of field.tabs) {
            visitGroup('name' in tab ? tab.name : undefined, tab.fields)
          }
          break
      }
    }
  }

  visit(fields)
  // A declared field wins even when its JSON looks like plugin metadata.
  if (!hasMetadataField && traversal.mode !== 'map') {
    if (readMetadata(result)) {
      delete result[metadataKey]
    }
    if (metadata && !Object.hasOwn(result, metadataKey)) {
      result[metadataKey] = metadata
    }
  }
  return result
}

export function previewDocument<T extends object>(
  fields: Field[],
  doc: T,
): { _sourceMap: ContentSourceMap } & T {
  const sourceMap: ContentSourceMap = Object.create(null)
  const preview = walkObject(fields, doc, '', { mode: 'preview', sourceMap }) as T
  return { ...preview, _sourceMap: { ...sourceMap } }
}

export function stripEditingMetadata<T extends object>(fields: Field[], doc: T): T {
  const clean = walkObject(fields, doc, '', { mode: 'strip' }) as { _sourceMap?: unknown } & T
  delete clean._sourceMap
  return clean
}

/**
 * Resolve editable paths from the Payload schema and the current document.
 * @param fields - Array of Payload fields to extract values from
 * @param document - The document object to extract values from
 * @returns The declared field type and current value for every editable path.
 */
export function buildEditableFieldMap(fields: Field[], document: unknown): EditableFieldMap {
  // Paths such as "constructor" must never resolve to inherited properties.
  const fieldMap: EditableFieldMap = Object.create(null)

  walkObject(fields, document, '', { fieldMap, mode: 'map' })

  return fieldMap
}

/** The public preview map contains only values, never internal schema metadata. */
export function buildSourceMap(fields: Field[], document: unknown): ContentSourceMap {
  const fieldMap = buildEditableFieldMap(fields, document)
  return Object.fromEntries(Object.entries(fieldMap).map(([path, field]) => [path, field.value]))
}
