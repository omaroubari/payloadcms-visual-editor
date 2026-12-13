import type { CollectionSlug, PayloadHandler, ValidationError } from 'payload'

import type { PayloadCMSPatch } from '../types.js'

import { buildPatchedUpdateData, PatchFieldError } from '../utils/payloodcms-patches.js'
import { buildSourceMap } from '../utils/source-map.js'

type VisualEditorMutationRequest = {
  action: 'publish' | 'save'
  collection: CollectionSlug
  id: number | string
  patches: PayloadCMSPatch[]
}

function isVisualEditorMutationRequest(value: unknown): value is VisualEditorMutationRequest {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<VisualEditorMutationRequest>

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

  if (!isVisualEditorMutationRequest(body)) {
    return Response.json({ error: 'Invalid visual editor mutation payload' }, { status: 400 })
  }

  if (!body.patches.length) {
    return Response.json({ error: 'At least one patch is required' }, { status: 400 })
  }

  try {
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
      collection: body.collection,
      depth: 0,
      draft: hasDrafts,
      overrideAccess: false,
      req: operationReq,
      user,
    })) as unknown as Record<string, unknown>

    const sourceMap = buildSourceMap(collection.fields, currentDocument)

    const invalid = body.patches.filter(
      (patch) => typeof patch?.path !== 'string' || !Object.hasOwn(sourceMap, patch.path),
    )
    if (invalid.length) {
      throw new PatchFieldError(
        invalid.map((patch) => ({
          message: 'Patch path does not resolve to an editable field',
          path: typeof patch?.path === 'string' ? patch.path : '',
        })),
      )
    }

    const data = buildPatchedUpdateData(currentDocument, body.patches)

    const updateData =
      body.action === 'publish'
        ? {
            ...data,
            _status: 'published',
          }
        : data

    const updatedDocument = await req.payload.update({
      id: body.id,
      collection: body.collection,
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
              .filter(({ path }) => body.patches.some((patch) => patch.path === path))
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
