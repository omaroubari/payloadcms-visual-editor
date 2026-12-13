import type { Annotation, EditableValue, PayloadCMSPatch } from '../types.js'
import type { EditableField, EditableFieldMap } from './source-map.js'

import { mergeRichText } from './merge-rich-text.js'

export type FieldError = { message: string; path: string }

export class PatchFieldError extends Error {
  constructor(public readonly errors: FieldError[]) {
    super(errors[0].message)
  }
}

// Paths come from the server's field map. Only traverse existing own properties,
// including numeric array indexes. Never create a missing group or row.
function setValueAtPath(target: Record<string, unknown>, path: string, value: EditableValue) {
  const segments = path.split('.')
  let parent = target
  for (const segment of segments.slice(0, -1)) {
    const child = parent[segment]
    if (!Object.hasOwn(parent, segment) || !child || typeof child !== 'object') {
      throw new Error('Patch path does not resolve to an editable field')
    }
    parent = child as Record<string, unknown>
  }
  const key = segments[segments.length - 1]
  if (!Object.hasOwn(parent, key)) {
    throw new Error('Patch path does not resolve to an editable field')
  }
  parent[key] = value
}

// The parser checks the wire format. Only the collection schema determines
// which value shape and merge strategy belong to a particular field.
function resolveValue(field: EditableField, { path, value }: PayloadCMSPatch): EditableValue {
  switch (field.type) {
    case 'richText':
      if (typeof value === 'string') {
        throw new Error('Expected a Lexical document')
      }
      return mergeRichText(field.value, value)
    case 'text':
    case 'textarea':
      if (typeof value !== 'string') {
        throw new Error(`PayloadCMSPatch value for "${path}" must be a string`)
      }
      return value
  }
}

export function applyPatchesToDocument<T extends Record<string, unknown>>(
  document: T,
  patches: PayloadCMSPatch[],
  fields: EditableFieldMap,
): T {
  const nextDocument = structuredClone(document)
  const errors: FieldError[] = []
  for (const patch of patches) {
    const { path } = patch
    if (!Object.hasOwn(fields, path)) {
      errors.push({ message: 'Patch path does not resolve to an editable field', path })
      continue
    }
    try {
      setValueAtPath(nextDocument, path, resolveValue(fields[path], patch))
    } catch (error) {
      errors.push({ message: error instanceof Error ? error.message : 'Invalid field value', path })
    }
  }

  if (errors.length) {
    throw new PatchFieldError(errors)
  }
  return nextDocument
}

export function buildPatchedUpdateData(
  document: Record<string, unknown>,
  patches: PayloadCMSPatch[],
  fields: EditableFieldMap,
): Record<string, unknown> {
  const patched = applyPatchesToDocument(document, patches, fields)
  const roots = new Set(patches.map(({ path }) => path.split('.')[0]))
  return Object.fromEntries([...roots].map((root) => [root, patched[root]]))
}

export function generatePatches(annotations: Annotation[]): PayloadCMSPatch[] {
  return annotations.flatMap(({ payloadCMS }) =>
    payloadCMS?.path ? [{ path: payloadCMS.path, value: payloadCMS.value }] : [],
  )
}
