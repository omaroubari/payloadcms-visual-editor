import type { Page } from '@/payload-types.js'

import { CTABlock } from './CallToAction/Component.js'
import { ContentBlock } from './Content/Component.js'
import { LogoCloud } from './Dusk/Cloud'
import { Footer } from './Dusk/Footer'
import { Integrations } from './Dusk/Integrations'
import { Pipeline } from './Dusk/Pipeline'
import { Pricing } from './Dusk/Pricing'
import { Stats } from './Dusk/Stats'
import { Workspace } from './Dusk/Workspace'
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
          case 'footer':
            return <Footer {...block} key={key} />
          case 'integrations':
            return <Integrations {...block} key={key} />
          case 'logoCloud':
            return <LogoCloud {...block} key={key} />
          case 'mediaBlock':
            return <MediaBlock {...block} key={key} />
          case 'pipeline':
            return <Pipeline {...block} key={key} />
          case 'pricing':
            return <Pricing {...block} key={key} />
          case 'stats':
            return <Stats {...block} key={key} />
          case 'testimonials':
            return <TestimonialsBlock {...block} key={key} />
          case 'workspace':
            return <Workspace {...block} key={key} />
        }
      })}
    </div>
  )
}
