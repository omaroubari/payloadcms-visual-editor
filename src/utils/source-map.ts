import type { Field } from 'payload'

import type { EditableValue } from './rich-text.js'

import { isRichTextValue } from './rich-text.js'

export type ContentSourceMap = Record<string, EditableValue>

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
  if (!isRecord(source)) {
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

/**
 * Recursively traverses Payload fields and builds a source map of editable values.
 * @param params.fields - Array of Payload fields to process
 * @param params.path - Current path in dot notation
 * @param params.source - Source document object to extract values from
 * @param params.sourceMap - Map to populate with path -> value entries
 */
function addEditableFields({
  fields,
  path,
  richTextOnly = false,
  source,
  sourceMap,
}: {
  fields: Field[]
  path: string
  richTextOnly?: boolean
  source: unknown
  sourceMap: ContentSourceMap
}): void {
  for (const field of fields) {
    switch (field.type) {
      case 'array':
      case 'blocks': {
        const rows = getNamedValue(source, field.name)
        if (!Array.isArray(rows)) {
          break
        }

        rows.forEach((row, index) => {
          if (!isRecord(row)) {
            return
          }
          const rowFields =
            field.type === 'array'
              ? field.fields
              : field.blocks.find((block) => block.slug === row.blockType)?.fields
          if (!rowFields) {
            return
          }

          addEditableFields({
            fields: rowFields,
            path: appendPath(path, `${field.name}.${index}`),
            richTextOnly: true,
            source: row,
            sourceMap,
          })
        })
        break
      }

      case 'collapsible':
      case 'row': {
        addEditableFields({
          fields: field.fields,
          path,
          richTextOnly,
          source,
          sourceMap,
        })
        break
      }

      case 'group': {
        const nextPath = 'name' in field ? appendPath(path, field.name) : path
        const nextSource = 'name' in field ? getNamedValue(source, field.name) : source

        addEditableFields({
          fields: field.fields,
          path: nextPath,
          richTextOnly,
          source: nextSource,
          sourceMap,
        })
        break
      }

      case 'richText': {
        const value = getNamedValue(source, field.name)

        if (isRichTextValue(value)) {
          sourceMap[appendPath(path, field.name)] = value
        }

        break
      }

      case 'tabs': {
        for (const tab of field.tabs) {
          if ('name' in tab && tab.name) {
            addEditableFields({
              fields: tab.fields,
              path: appendPath(path, tab.name),
              richTextOnly,
              source: getNamedValue(source, tab.name),
              sourceMap,
            })
          } else {
            addEditableFields({
              fields: tab.fields,
              path,
              richTextOnly,
              source,
              sourceMap,
            })
          }
        }
        break
      }
      case 'text':
      case 'textarea': {
        if (richTextOnly) {
          break
        }
        const value = getNamedValue(source, field.name)

        if (typeof value === 'string') {
          sourceMap[appendPath(path, field.name)] = value
        }

        break
      }
    }
  }
}

/**
 * Builds a source map from Payload fields and a document.
 * Maps nested field paths to their plain-text or Lexical values for editing.
 * @param fields - Array of Payload fields to extract values from
 * @param document - The document object to extract values from
 * @returns Record mapping field paths to their editable values
 */
export function buildSourceMap(fields: Field[], document: unknown): ContentSourceMap {
  const sourceMap: ContentSourceMap = {}

  addEditableFields({
    fields,
    path: '',
    source: document,
    sourceMap,
  })

  return sourceMap
}
