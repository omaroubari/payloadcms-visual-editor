import type { Annotation, PayloadCMSPatch } from '../types.js'

import { mergeRichText } from './merge-rich-text.js'
import { type EditableValue, isRichTextValue } from './rich-text.js'

type JsonLike = { [key: string]: JsonLike } | boolean | JsonLike[] | null | number | string

export type FieldError = { message: string; path: string }

export class PatchFieldError extends Error {
  constructor(public readonly errors: FieldError[]) {
    super(errors[0].message)
  }
}

function cloneValue<T>(value: T): T {
  if (typeof structuredClone === 'function') {
    return structuredClone(value)
  }

  return JSON.parse(JSON.stringify(value)) as T
}

function getPathSegments(path: string): string[] {
  return path.split('.').filter(Boolean)
}

function validatePatch(patch: Record<string, unknown>) {
  const { path, value, op } = patch

  if (op !== undefined) {
    throw new Error('Patch operation must be undefined - only "add" is supported')
  }

  if (typeof path !== 'string' || !path.trim()) {
    throw new Error('PayloadCMSPatch path is required')
  }

  return { path, value }
}

function getValueAtPath(value: JsonLike, path: string): JsonLike | undefined {
  let current: JsonLike | undefined = value

  for (const segment of getPathSegments(path)) {
    // if `current` is an array, reassign its value to the current segment
    if (Array.isArray(current)) {
      const index = Number(segment)

      current = current[index]
      continue
    }

    if (!current || typeof current !== 'object') {
      return undefined
    }

    current = current[segment]
  }

  return current
}

function setValueAtPath(target: JsonLike, path: string, nextValue: EditableValue): void {
  const segments = getPathSegments(path)

  if (!segments.length) {
    throw new Error('PayloadCMSPatch path is required')
  }

  let current = target
  // stop traversing one segment early so we reach the PARENT object of the final property
  for (let index = 0; index < segments.length - 1; index++) {
    const segment = segments[index]
    if (Array.isArray(current)) {
      current = current[Number(segment)]
      continue
    }

    if (!current || typeof current !== 'object') {
      throw new Error(`Cannot set patch at "${path}"`)
    }

    current = current[segment]
  }

  const lastSegment = segments[segments.length - 1]

  if (Array.isArray(current)) {
    current[Number(lastSegment)] = nextValue as JsonLike
    return
  }

  if (!current || typeof current !== 'object') {
    throw new Error(`Cannot set patch at "${path}"`)
  }

  current[lastSegment] = nextValue as JsonLike
}

function setNestedValue(target: Record<string, unknown>, path: string, value: unknown): void {
  const segments = getPathSegments(path)
  let current: Record<string, unknown> = target

  for (let index = 0; index < segments.length - 1; index += 1) {
    const segment = segments[index]
    const existing = current[segment]

    if (!existing || Array.isArray(existing) || typeof existing !== 'object') {
      current[segment] = {}
    }

    current = current[segment] as Record<string, unknown>
  }

  current[segments[segments.length - 1]] = value
}

export function applyPatchesToDocument<T extends Record<string, unknown>>(
  document: T,
  patches: PayloadCMSPatch[],
): T {
  const nextDocument = cloneValue(document)
  const errors: FieldError[] = []
  for (const patch of patches) {
    const { path, value } = validatePatch(patch)
    const current = getValueAtPath(nextDocument as JsonLike, path)
    if (isRichTextValue(current)) {
      if (!isRichTextValue(value)) {
        errors.push({ path, message: 'Expected a Lexical document' })
        continue
      }
      try {
        setValueAtPath(nextDocument as JsonLike, path, mergeRichText(current, value))
      } catch (error) {
        errors.push({ path, message: error instanceof Error ? error.message : 'Invalid rich text' })
      }
    } else if (typeof value !== 'string') {
      errors.push({ path, message: `PayloadCMSPatch value for "${path}" must be a string` })
    } else if (typeof current !== 'string') {
      errors.push({
        path,
        message: `PayloadCMSPatch path "${path}" must resolve to an existing string field`,
      })
    } else {
      setValueAtPath(nextDocument as JsonLike, path, value)
    }
  }

  if (errors.length) {
    throw new PatchFieldError(errors)
  }

  return nextDocument
}

export function buildPatchedUpdateData<T extends Record<string, unknown>>(
  document: T,
  patches: PayloadCMSPatch[],
): Record<string, unknown> {
  const patchedDocument = applyPatchesToDocument(document, patches)
  const updateData: Record<string, unknown> = {}
  // extract root-level fields that were modified
  const rootPaths = new Set(patches.map((patch) => getPathSegments(patch.path)[0]).filter(Boolean))
  // create minimal update payload
  for (const rootPath of rootPaths) {
    setNestedValue(updateData, rootPath, patchedDocument[rootPath])
  }

  return updateData
}

export function generatePatches(annotations: Annotation[]) {
  const patches: PayloadCMSPatch[] = []
  for (const { payloadCMS } of annotations) {
    if (payloadCMS?.path) {
      patches.push({ path: payloadCMS.path, value: payloadCMS.value })
    }
  }
  return patches
}
