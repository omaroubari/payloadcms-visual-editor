import type { Page } from '@/payload-types.js'

import { CTABlock } from './CallToAction/Component.js'
import { ContentBlock } from './Content/Component.js'
import { FAQsBlock } from './FAQs/Component.js'
import { FeaturesBlock } from './Features/Component.js'
import { MediaBlock } from './MediaBlock/Component.js'
import { TestimonialsBlock } from './Testimonials/Component.js'

type RenderBlocksProps = {
  blocks?: Page['layout']
}

export const RenderBlocks = ({ blocks }: RenderBlocksProps) => {
  if (!blocks?.length) {
    return null
  }

  return (
    <div>
      {blocks.map((block, index) => {
        const key = block.id ?? index
        switch (block.blockType) {
          case 'content':
            return <ContentBlock {...block} key={key} />
          case 'cta':
            return <CTABlock {...block} key={key} />
          case 'faqs':
            return <FAQsBlock {...block} key={key} />
          case 'features':
            return <FeaturesBlock {...block} key={key} />
          case 'mediaBlock':
            return <MediaBlock {...block} key={key} />
          case 'testimonials':
            return <TestimonialsBlock {...block} key={key} />
        }
      })}
    </div>
  )
}
