import type { PayloadHandler, ValidationError } from 'payload'

import type { PayloadCMSPatch } from '../types.js'

import { parsePatches } from '../utils/parse-patches.js'
import { buildPatchedUpdateData, PatchFieldError } from '../utils/payloadcms-patches.js'
import { buildEditableFieldMap } from '../utils/source-map.js'

type MutationEnvelope = {
  action: 'publish' | 'save'
  collection: string
  id: number | string
  patches: unknown
}

function isMutationEnvelope(value: unknown): value is MutationEnvelope {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<MutationEnvelope>

  return (
    (candidate.action === 'save' || candidate.action === 'publish') &&
    typeof candidate.collection === 'string' &&
    (typeof candidate.id === 'string' || typeof candidate.id === 'number') &&
    Array.isArray(candidate.patches)
  )
}

export const visualEditorMutationHandler: PayloadHandler = async (req) => {
  const user = req.user ?? (await req.payload.auth({ headers: req.headers, req })).user
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const operationReq = {
    ...req,
    user,
  }

  if (!req.json) {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const body = await req.json().catch(() => null)

  if (!isMutationEnvelope(body)) {
    return Response.json({ error: 'Invalid visual editor mutation payload' }, { status: 400 })
  }

  let patches: PayloadCMSPatch[] = []
  try {
    patches = parsePatches(body.patches)

    const collection = req.payload.config.collections.find(
      (entry) => entry.slug === body.collection,
    )

    if (!collection?.fields.some((field) => field.type === 'json' && field.name === '_sourceMap')) {
      return Response.json(
        { error: 'Collection is not enabled for visual editing' },
        { status: 400 },
      )
    }

    const hasDrafts = Boolean(collection.versions?.drafts)

    if (body.action === 'publish' && !hasDrafts) {
      return Response.json(
        { error: 'Publish is only available for draft-enabled collections' },
        { status: 400 },
      )
    }

    const currentDocument = (await req.payload.findByID({
      id: body.id,
      collection: collection.slug,
      depth: 0,
      draft: hasDrafts,
      overrideAccess: false,
      req: operationReq,
      user,
    })) as unknown as Record<string, unknown>

    const fields = buildEditableFieldMap(collection.fields, currentDocument)
    const data = buildPatchedUpdateData(currentDocument, patches, fields)

    const updateData =
      body.action === 'publish'
        ? {
            ...data,
            _status: 'published',
          }
        : data

    const updatedDocument = await req.payload.update({
      id: body.id,
      collection: collection.slug,
      data: updateData,
      depth: 0,
      draft: hasDrafts,
      overrideAccess: false,
      req: operationReq,
      user,
    })

    return Response.json({ doc: updatedDocument })
  } catch (error) {
    // This module is also bundled by frontend imports of the plugin entry point.
    // Keep Payload server code out of that bundle.
    const errors = (error as null | ValidationError)?.data?.errors
    const fieldErrors =
      error instanceof PatchFieldError
        ? error.errors
        : Array.isArray(errors)
          ? errors
              .filter(({ path }) => patches.some((patch) => patch.path === path))
              .map(({ message, path }) => ({ message, path }))
          : []

    if (fieldErrors.length) {
      const { message, path } = fieldErrors[0]
      return Response.json({ error: message, fieldErrors, path }, { status: 400 })
    }

    const message =
      error instanceof Error ? error.message : 'Unable to apply visual editor mutation'

    return Response.json({ error: message }, { status: 400 })
  }
}
