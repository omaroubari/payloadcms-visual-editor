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
    <section className="bg-muted py-16 md:py-24">
      <div className="mx-auto max-w-5xl px-4 md:px-6">
        <div>
          <RichText {...editable(block, 'header')} className="[&_p]:text-balance" data={header} />
        </div>

        <div className="mt-12">
          <Accordion className="bg-card ring-foreground/5 rounded-(--radius) w-full border border-transparent px-8 py-3 shadow ring-1">
            {items.map((item, index) => {
              if (!item.question) {
                return null
              }

              return (
                <AccordionItem
                  className="border-dotted"
                  key={`${item.question}-${index}`}
                  value={`item-${index + 1}`}
                >
                  <AccordionTrigger className="cursor-pointer text-base hover:no-underline">
                    <span {...editable(item, 'question')}>{item.question}</span>
                  </AccordionTrigger>
                  <AccordionContent keepMounted>
                    <p {...editable(item, 'answer')} className="text-base">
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
