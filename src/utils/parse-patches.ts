import type { PayloadCMSPatch } from '../types.js'

import { type FieldError, PatchFieldError } from './payloadcms-patches.js'
import { isRichTextValue } from './rich-text.js'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/** Parse the wire format only. The server's field map determines which values belong at each path. */
export function parsePatches(input: unknown): PayloadCMSPatch[] {
  if (!Array.isArray(input) || !input.length) {
    throw new Error('At least one patch is required')
  }

  const patches: PayloadCMSPatch[] = []
  const errors: FieldError[] = []
  for (const entry of input) {
    if (!isPlainObject(entry)) {
      throw new Error('Each patch must be an object')
    }
    const { path, value } = entry
    if (!Object.hasOwn(entry, 'path') || typeof path !== 'string' || !path.trim()) {
      throw new Error('Patch path is required')
    }
    if (path.split('.').some((part) => !part || part !== part.trim())) {
      throw new Error('Patch path must contain nonempty dot-separated segments')
    }

    if (Object.hasOwn(entry, 'op')) {
      errors.push({ message: 'Patch operations are not supported', path })
    } else if (
      !Object.hasOwn(entry, 'value') ||
      (typeof value !== 'string' && !isRichTextValue(value))
    ) {
      errors.push({
        message: `Patch value for "${path}" must be a string or Lexical document`,
        path,
      })
    } else {
      // Never pass through client-provided field types or other metadata.
      patches.push({ path, value })
    }
  }
  if (errors.length) {
    throw new PatchFieldError(errors)
  }
  return patches
}
