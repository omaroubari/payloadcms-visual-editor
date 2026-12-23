import type { StatsBlock } from '@/payload-types'

import { RichText } from '@/components/rich-text'
import { editable } from 'payloadcms-visual-editor'

export function Stats(block: StatsBlock) {
  return (
    <section className="py-16 md:py-20" id="stats">
      <div className="mx-auto grid max-w-7xl gap-4 px-6 md:grid-cols-2 md:gap-6">
        <RichText
          {...editable(block, 'header')}
          className="max-w-4xl text-balance"
          data={block.header}
        />
        <div className="flex flex-col gap-32 md:mx-auto xl:gap-44">
          <p
            {...editable(block, 'description')}
            className="text-muted-foreground text-lg text-balance"
          >
            {block.description}
          </p>
          <div className="grid gap-12 md:grid-cols-3">
            {block.items.map((item) => (
              <div className="space-y-3 border-t pt-6" key={item.id}>
                <div {...editable(item, 'value')} className="text-4xl font-semibold tracking-tight">
                  {item.value}
                </div>
                <p {...editable(item, 'label')} className="text-muted-foreground">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
