import type { CallToActionSectionBlock } from '@/payload-types.js'

import { CMSLink } from '@/components/cms-link'
import { RichText } from '@/components/rich-text'
import { cn } from '@/lib/utils'
import { editable } from 'payloadcms-visual-editor'

export const CTABlock = (block: CallToActionSectionBlock) => {
  const { header, links } = block
  if (!header && !links?.length) {
    return null
  }

  return (
    <section className="py-16 md:py-20" id="cta">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto max-w-4xl text-center">
          <RichText
            {...editable(block, 'header')}
            className="[&_p]:mx-auto [&_p]:max-w-2xl [&_h2]:text-4xl! [&_h2]:font-semibold! [&_h2]:tracking-tight! lg:[&_h2]:text-5xl! xl:[&_h2]:text-6xl!"
            data={header}
          />
          {links?.length ? (
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {links.map(({ id, link }, index) => (
                <CMSLink
                  key={id ?? index}
                  {...link}
                  className={cn(
                    'h-10 rounded-full px-5 text-sm duration-200 active:scale-98',
                    link.appearance === 'outline' && 'bg-foreground/5 shadow-black/10',
                  )}
                  labelAttrs={editable(link, 'label')}
                  size="lg"
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
