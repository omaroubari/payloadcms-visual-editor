import type { FAQsBlock as FAQsBlockType } from '@/payload-types.js'

import { CMSLink } from '@/components/cms-link'
import { RichText } from '@/components/rich-text'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from 'dev/components/ui/accordion'
import { editable } from 'payloadcms-visual-editor'

export const FAQsBlock = (block: FAQsBlockType) => {
  const { header, items, supportLink, supportText } = block
  if (!header || !items?.length) {
    return null
  }

  return (
    <section className="py-16 md:py-24" id="faq">
      <div className="mx-auto grid max-w-7xl gap-12 px-6 md:grid-cols-2 md:gap-6">
        <div className="max-w-sm">
          <RichText
            {...editable(block, 'header')}
            className="[&_h2]:text-4xl! [&_h2]:font-medium [&_h2]:tracking-tight! [&_p]:text-balance"
            data={header}
          />
        </div>

        <div className="min-w-0">
          <Accordion className="w-full">
            {items.map((item, index) => {
              if (!item.question) {
                return null
              }

              return (
                <AccordionItem
                  className="border-dashed"
                  key={item.id ?? index}
                  value={item.id ?? `item-${index + 1}`}
                >
                  <AccordionTrigger className="cursor-pointer text-base hover:no-underline">
                    <span {...editable(item, 'question')}>{item.question}</span>
                  </AccordionTrigger>
                  <AccordionContent keepMounted>
                    <p {...editable(item, 'answer')} className="text-muted-foreground text-base">
                      {item.answer}
                    </p>
                  </AccordionContent>
                </AccordionItem>
              )
            })}
          </Accordion>

          {supportText || supportLink ? (
            <p className="text-muted-foreground mt-6">
              {supportText ? <span {...editable(block, 'supportText')}>{supportText}</span> : null}
              {supportText && supportLink ? ' ' : null}
              <CMSLink
                {...supportLink}
                appearance="inline"
                className="text-primary font-medium hover:underline"
                labelAttrs={supportLink ? editable(supportLink, 'label') : undefined}
              />
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}
