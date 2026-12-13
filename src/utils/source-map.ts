import type { Field } from 'payload'

import type { EditableValue } from '../types.js'
import type { RichTextValue } from './rich-text.js'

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

/**
 * Recursively traverses Payload fields and builds a source map of editable values.
 * @param params.fields - Array of Payload fields to process
 * @param params.path - Current path in dot notation
 * @param params.source - Source document object to extract values from
 * @param params.fieldMap - Map to populate with path -> value entries
 */
function addEditableFields({
  fieldMap,
  fields,
  path,
  richTextOnly = false,
  source,
}: {
  fieldMap: EditableFieldMap
  fields: Field[]
  path: string
  richTextOnly?: boolean
  source: unknown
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
              : field.blocks.find((block) => block.slug === getNamedValue(row, 'blockType'))?.fields
          if (!rowFields) {
            return
          }

          addEditableFields({
            fieldMap,
            fields: rowFields,
            path: appendPath(path, `${field.name}.${index}`),
            richTextOnly: true,
            source: row,
          })
        })
        break
      }

      case 'collapsible':
      case 'row': {
        addEditableFields({
          fieldMap,
          fields: field.fields,
          path,
          richTextOnly,
          source,
        })
        break
      }

      case 'group': {
        const nextPath = 'name' in field ? appendPath(path, field.name) : path
        const nextSource = 'name' in field ? getNamedValue(source, field.name) : source

        addEditableFields({
          fieldMap,
          fields: field.fields,
          path: nextPath,
          richTextOnly,
          source: nextSource,
        })
        break
      }

      case 'richText': {
        const value = getNamedValue(source, field.name)

        if (isRichTextValue(value)) {
          fieldMap[appendPath(path, field.name)] = { type: field.type, value }
        }

        break
      }

      case 'tabs': {
        for (const tab of field.tabs) {
          if ('name' in tab && tab.name) {
            addEditableFields({
              fieldMap,
              fields: tab.fields,
              path: appendPath(path, tab.name),
              richTextOnly,
              source: getNamedValue(source, tab.name),
            })
          } else {
            addEditableFields({
              fieldMap,
              fields: tab.fields,
              path,
              richTextOnly,
              source,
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
          fieldMap[appendPath(path, field.name)] = { type: field.type, value }
        }

        break
      }
    }
  }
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

  addEditableFields({
    fieldMap,
    fields,
    path: '',
    source: document,
  })

  return fieldMap
}

/** The public preview map contains only values, never internal schema metadata. */
export function buildSourceMap(fields: Field[], document: unknown): ContentSourceMap {
  const fieldMap = buildEditableFieldMap(fields, document)
  return Object.fromEntries(Object.entries(fieldMap).map(([path, field]) => [path, field.value]))
}
