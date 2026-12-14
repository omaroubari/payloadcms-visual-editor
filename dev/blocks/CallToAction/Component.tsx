import type { CallToActionSectionBlock } from '@/payload-types.js'

import { CMSLink } from '@/components/cms-link'
import { RichText } from '@/components/rich-text'

import type { EditableBlock } from '../RenderBlocks.js'

export const CTABlock = ({ editable, header, links }: CallToActionSectionBlock & EditableBlock) => {
  if (!header && !links?.length) {
    return null
  }

  return (
    <section>
      <div className="py-12">
        <div className="mx-auto max-w-5xl px-6">
          <div className="space-y-6 text-center">
            <RichText
              {...editable('header')}
              className="[&_p]:mx-auto [&_p]:max-w-2xl [&_h2]:text-3xl lg:[&_h2]:text-4xl"
              data={header}
            />
            {links?.length ? (
              <div className="flex flex-wrap justify-center gap-3">
                {links.map(({ link }, index) => (
                  <CMSLink
                    key={index}
                    {...link}
                    labelAttrs={editable(`links.${index}.link.label`)}
                    size="lg"
                  />
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}
