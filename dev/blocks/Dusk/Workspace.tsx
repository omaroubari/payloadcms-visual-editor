import type { WorkspaceBlock } from '@/payload-types'

import { RichText } from '@/components/rich-text'
import { cn } from '@/lib/utils'
import { Cpu, Zap } from 'lucide-react'
import { editable } from 'payloadcms-visual-editor'

export function Workspace(block: WorkspaceBlock) {
  const media = typeof block.media === 'object' ? block.media : null
  return (
    <section className="overflow-hidden py-16 md:py-20" id="product">
      <div className="mx-auto max-w-7xl space-y-8 px-6 md:space-y-16">
        <RichText
          {...editable(block, 'header')}
          className="max-w-2xl max-lg:pr-6 lg:[&_h2]:text-6xl!"
          data={block.header}
        />
        <div className={cn('grid items-center gap-6', media?.url && 'lg:grid-cols-3 lg:gap-20')}>
          {media?.url && (
            <div className="relative mask-b-from-65% max-lg:-mr-6 lg:col-span-2">
              <div className="relative overflow-hidden p-px max-sm:-mr-56">
                <div className="bg-background ring-foreground/6.5 before:mask-radial-at-top-left before:mask-radial-from-65% before:mask-radial-[100%_60%] before:border-foreground/10 relative rounded-2xl p-2 shadow-xl shadow-black/50 ring before:absolute before:-inset-px before:z-10 before:size-56 before:rounded-tl-2xl before:border-l before:border-t">
                  <div className="bg-foreground/2 absolute inset-0 z-1 rounded-2xl" />
                  <img
                    alt="Team inbox with a customer conversation"
                    className="bg-background relative h-auto w-full rounded-2xl"
                    height={media.height ?? undefined}
                    loading="lazy"
                    src={media.url}
                    width={media.width ?? undefined}
                  />
                </div>
              </div>
            </div>
          )}
          <div className="relative space-y-4">
            <p
              {...editable(block, 'description')}
              className="text-muted-foreground text-2xl text-balance"
            >
              {block.description}
            </p>
            <div className="grid gap-4 pt-6 sm:grid-cols-2">
              {block.items.map((item, i) => {
                const Icon = i === 0 ? Zap : Cpu
                return (
                  <div className="text-balance" key={item.id}>
                    <Icon aria-hidden className="inline size-4 -translate-y-0.5" />{' '}
                    <RichText
                      {...editable(item, 'richText')}
                      className="copy inline [&_h3]:font-medium!"
                      data={item.richText}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
