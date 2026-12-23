import type { PricingBlock } from '@/payload-types'

import { CMSLink } from '@/components/cms-link'
import { RichText } from '@/components/rich-text'
import { cn } from '@/lib/utils'
import { Check } from 'lucide-react'
import { editable } from 'payloadcms-visual-editor'

export function Pricing(block: PricingBlock) {
  return (
    <section className="mx-auto max-w-7xl px-6 py-16 md:py-20" id="pricing">
      <RichText {...editable(block, 'header')} className="max-w-sm" data={block.header} />
      <div className="mt-12 grid gap-1.5 border max-lg:mx-auto max-lg:max-w-sm lg:mt-20 lg:auto-cols-fr lg:grid-flow-col">
        {block.items.map((item) => (
          <article
            className={cn(
              'flex min-w-0 flex-col gap-8 p-6 wrap-anywhere max-lg:border-y max-lg:first:border-t-0 max-lg:last:border-b-0 lg:border-x lg:first:border-l-0 lg:last:border-r-0',
              item.link.appearance === 'default' && 'bg-card',
            )}
            key={item.id}
          >
            <div>
              <h3 {...editable(item, 'name')} className="text-lg font-medium">
                {item.name}
              </h3>
              <p
                {...editable(item, 'description')}
                className="text-muted-foreground text-lg font-medium"
              >
                {item.description}
              </p>
              <div className="my-8 text-4xl font-medium tracking-tight">
                <span {...editable(item, 'price')}>{item.price}</span>{' '}
                <span className="text-muted-foreground text-lg">/mo</span>
              </div>
              <CMSLink
                {...item.link}
                className="w-full rounded-full"
                labelAttrs={editable(item.link, 'label')}
                size="default"
              />
            </div>
            <ul {...editable(item, 'benefits')} className="text-muted-foreground space-y-3">
              {item.benefits.split('\n').map((benefit, index) => (
                <li className="flex items-start gap-3" key={index}>
                  <Check aria-hidden className="mt-1.5 size-3 shrink-0" />
                  <span>
                    {index > 0 && '\n'}
                    {benefit}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  )
}
