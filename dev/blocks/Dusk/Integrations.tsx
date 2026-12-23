import type { IntegrationsBlock } from '@/payload-types'

import { RichText } from '@/components/rich-text'
import { ArrowLeftRight, Bell, LineChart, Users } from 'lucide-react'
import Image from 'next/image'
import { editable } from 'payloadcms-visual-editor'

const icons = [ArrowLeftRight, Bell, Users, LineChart]

export function Integrations(block: IntegrationsBlock) {
  return (
    <section className="overflow-hidden py-16 md:py-20" id="solutions">
      <div className="mx-auto max-w-7xl space-y-12 px-6">
        <RichText
          {...editable(block, 'header')}
          className="relative z-10 max-w-4xl text-balance"
          data={block.header}
        />
        <div className="relative -mx-6 overflow-hidden px-3 pt-3 md:-mx-8">
          <div className="mask-radial-at-top-left mask-radial-from-65% mask-radial-[100%_60%] z-1 absolute inset-3 size-64 rounded-tl-3xl border-l border-t md:size-96 lg:inset-4" />
          <div className="relative aspect-88/36 min-w-2xl mask-b-from-75% mask-b-to-95%">
            <Image
              alt="Shared customer inbox"
              className="absolute inset-0 z-10"
              height={1137}
              sizes="(min-width: 1280px) 1280px, (max-width: 672px) 672px, 100vw"
              src="/dusk/mail-upper.png"
              width={2797}
            />
            <Image
              alt=""
              className="opacity-75"
              height={1137}
              sizes="(min-width: 1280px) 1280px, (max-width: 672px) 672px, 100vw"
              src="/dusk/mail-back.png"
              width={2797}
            />
          </div>
        </div>
        <div className="max-sm:*:not-last:border-b max-sm:*:not-last:pb-3 mt-12 grid gap-3 *:max-w-xs sm:grid-cols-2 md:mt-16 md:gap-y-6 lg:mt-24 lg:grid-cols-4 lg:gap-6">
          {block.items.map((item, i) => {
            const Icon = icons[i] ?? Bell
            return (
              <p className="text-muted-foreground text-balance" key={item.id}>
                <Icon aria-hidden className="text-foreground inline size-4 -translate-y-0.5" />{' '}
                <span {...editable(item, 'title')} className="text-foreground font-medium">
                  {item.title}
                </span>{' '}
                <span {...editable(item, 'description')}>{item.description}</span>
              </p>
            )
          })}
        </div>
      </div>
    </section>
  )
}
