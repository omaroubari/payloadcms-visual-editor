import type { Page } from '@/payload-types.js'

import { type ContentSourceMap, createEditableAttrs } from 'payloadcms-visual-editor'

import { CTABlock } from './CallToAction/Component.js'
import { ContentBlock } from './Content/Component.js'
import { FAQsBlock } from './FAQs/Component.js'
import { FeaturesBlock } from './Features/Component.js'
import { MediaBlock } from './MediaBlock/Component.js'
import { TestimonialsBlock } from './Testimonials/Component.js'

export type EditableBlock = {
  editable: ReturnType<typeof createEditableAttrs>
}

type RenderBlocksProps = {
  blocks?: Page['layout']
  sourceMap?: ContentSourceMap
}

export const RenderBlocks = ({ blocks, sourceMap }: RenderBlocksProps) => {
  if (!blocks?.length) {
    return null
  }

  const attrs = createEditableAttrs(sourceMap)
  return (
    <div>
      {blocks.map((block, index) => {
        const key = block.id ?? index
        const editable = (field: string) => attrs(`layout.${index}.${field}`)
        switch (block.blockType) {
          case 'content':
            return <ContentBlock {...block} editable={editable} key={key} />
          case 'cta':
            return <CTABlock {...block} editable={editable} key={key} />
          case 'faqs':
            return <FAQsBlock {...block} editable={editable} key={key} />
          case 'features':
            return <FeaturesBlock {...block} editable={editable} key={key} />
          case 'mediaBlock':
            return <MediaBlock {...block} editable={editable} key={key} />
          case 'testimonials':
            return <TestimonialsBlock {...block} editable={editable} key={key} />
        }
      })}
    </div>
  )
}
