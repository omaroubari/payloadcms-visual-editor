import configPromise from '@payload-config'
import { RenderBlocks } from 'dev/blocks/RenderBlocks.js'
import { RenderHero } from 'dev/heros/RenderHero'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import { VisualEditorToolbar } from 'payloadcms-visual-editor/client'

type Args = {
  params: Promise<{
    slug?: string
  }>
}

export default async function Page({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { slug = 'home' } = await paramsPromise
  const payload = await getPayload({ config: configPromise })

  const pageResult = await payload.find({
    collection: 'pages',
    context: {
      contentSourceMap: draft,
    },
    draft,
    limit: 1,
    pagination: false,
    where: {
      slug: {
        equals: decodeURIComponent(slug),
      },
    },
  })

  const page = pageResult.docs[0]

  if (!page) {
    return (
      <main className="flex min-h-screen items-center justify-center px-6">
        <h1 className="text-2xl font-semibold">Page not found</h1>
      </main>
    )
  }

  const content = (
    <main
      className={
        page.hero.type === 'highImpact'
          ? 'dusk dark bg-background text-foreground min-h-screen'
          : 'bg-background min-h-screen'
      }
      id="top"
    >
      <RenderHero {...page.hero} />
      <RenderBlocks blocks={page.layout} />
    </main>
  )

  if (!draft || !page._sourceMap) {
    return content
  }

  return (
    <>
      {content}
      <VisualEditorToolbar
        documentInfo={{ id: page.id, collection: 'pages', hasDrafts: true }}
        key={page.id}
      />
    </>
  )
}
