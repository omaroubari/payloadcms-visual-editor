# Adding a draft-mode entry

The toolbar should appear only for an authenticated editor in Next.js draft mode. When the site has no route that turns draft mode on, add the conventional Payload pair: a preview route that checks the Payload session, and an exit route.

```ts
// app/(frontend)/next/preview/route.ts
import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload, type PayloadRequest } from 'payload'

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url)
  const path = searchParams.get('path')
  if (searchParams.get('previewSecret') !== process.env.PREVIEW_SECRET) {
    return new Response('Not allowed', { status: 403 })
  }
  if (!path?.startsWith('/')) {
    return new Response('Relative path required', { status: 400 })
  }

  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: req.headers, req: req as unknown as PayloadRequest })
  const draft = await draftMode()
  if (!user) {
    draft.disable()
    return new Response('Not allowed', { status: 403 })
  }
  draft.enable()
  redirect(path)
}
```

```ts
// app/(frontend)/next/exit-preview/route.ts
import { draftMode } from 'next/headers'

export async function GET(): Promise<Response> {
  ;(await draftMode()).disable()
  return new Response('Draft mode is disabled')
}
```

Point each enabled collection's `admin.preview` (and `admin.livePreview.url`, if the project uses Live Preview) at `/next/preview?path=<frontend path>&previewSecret=<secret>`. Add `PREVIEW_SECRET` to the environment and to `.env.example`.

For draft-enabled collections, the page fetch also needs `draft` (and usually `overrideAccess: draft`) so draft-mode reads return the latest draft. Public reads stay limited to published documents.

**Done when** the admin's Preview button opens the frontend page in draft mode for a logged-in user, and requesting `/next/preview` with no session returns 403.
