import { HeroHeader } from '@/blocks/Dusk/Header'
import { CMSLink } from '@/components/cms-link'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { editable } from 'payloadcms-visual-editor'

import type { HeroData } from '../RenderHero'

export function HighImpactHero(hero: HeroData) {
  const { announcement, heading, links, media, subheading } = hero
  if (!heading) {
    return null
  }
  const split = heading.indexOf('. ')

  return (
    <>
      <HeroHeader />

      <section className="overflow-hidden">
        <div className="relative pt-24 md:pt-40 lg:pb-20 2xl:pt-64">
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2">
            <div>
              {announcement && (
                <Link className="flex w-fit items-center gap-2 font-medium" href="#product">
                  <span className="text-sm">New</span>
                  <span
                    {...editable(hero, 'announcement')}
                    className="text-muted-foreground text-sm"
                  >
                    {announcement}
                  </span>

                  <ArrowRight className="size-3.5" />
                </Link>
              )}

              <div className="mt-8 flex max-w-md flex-col gap-4">
                <h1
                  {...editable(hero, 'heading')}
                  className="text-balance text-5xl font-medium tracking-[-0.075em] md:text-6xl"
                >
                  {split < 0 ? (
                    heading
                  ) : (
                    <>
                      {heading.slice(0, split + 1)}{' '}
                      <span className="text-muted-foreground">{heading.slice(split + 2)}</span>
                    </>
                  )}
                </h1>

                <div className="flex max-w-md flex-col gap-6">
                  <p
                    {...editable(hero, 'subheading')}
                    className="text-muted-foreground tracking-[-0.022em]"
                  >
                    {subheading}
                  </p>

                  <div className="flex flex-wrap gap-3">
                    {links?.map(({ id, link }) => (
                      <CMSLink
                        key={id ?? link.label}
                        {...link}
                        className={
                          link.appearance === 'outline' ? 'rounded-full bg-white/5' : 'rounded-full'
                        }
                        labelAttrs={editable(link, 'label')}
                        size="default"
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="sm:aspect-5/3 lg:aspect-5/4 relative aspect-square overflow-hidden rounded-3xl w-full lg:ml-auto lg:max-w-[31rem] 2xl:max-w-xl">
              <div className="bg-background min-w-3xl ring-foreground/6.5 before:mask-radial-at-top-left before:mask-radial-from-65% before:mask-radial-[100%_60%] before:ring-foreground before:border-foreground/10 absolute left-6 top-6 z-10 rounded-2xl p-2 shadow-lg ring before:absolute before:-inset-px before:z-10 before:size-56 before:rounded-tl-2xl before:border-l before:border-t lg:left-8 lg:top-8">
                <div aria-hidden className="bg-foreground/2 z-1 absolute inset-0 rounded-2xl" />
                <img
                  alt="CRM inbox and conversation view"
                  className="bg-background aspect-15/8 relative rounded-2xl"
                  fetchPriority="high"
                  height="1440"
                  src={(typeof media === 'object' && media?.url) || '/dusk/mail-back.png'}
                  width="2700"
                />
              </div>

              <img
                alt=""
                className="size-full rotate-180 rounded-3xl object-cover object-bottom"
                height={1000}
                src="/dusk/backdrop.jpg"
                width={1313}
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
