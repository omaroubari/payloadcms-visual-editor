import type { TestimonialsBlock as TestimonialsBlockType } from '@/payload-types'

import { RichText } from '@/components/rich-text'
import { Avatar, AvatarFallback, AvatarImage } from 'dev/components/ui/avatar'
import { cn } from 'dev/lib/utils'
import { Star } from 'lucide-react'
import { editable } from 'payloadcms-visual-editor'

export const TestimonialsBlock = (block: TestimonialsBlockType) => {
  const { header, items } = block
  if (!items?.length) {
    return null
  }

  return (
    <section>
      <div className="py-24">
        <div className="@container mx-auto w-full max-w-5xl px-6">
          <RichText {...editable(block, 'header')} className="mb-12 max-w-2xl" data={header} />
          <div className="@lg:grid-cols-2 @3xl:grid-cols-3 @3xl:gap-12 grid gap-6">
            {items.map((testimonial, index) => {
              const stars = Number(testimonial.stars ?? '5')
              const name = testimonial.name?.trim() || 'Anonymous'

              return (
                <div key={`${name}-${index}`}>
                  <div className="flex gap-1">
                    {Array.from({ length: 5 }).map((_, starIndex) => (
                      <Star
                        className={cn(
                          'size-4',
                          starIndex < stars
                            ? 'fill-primary stroke-primary'
                            : 'fill-foreground/15 stroke-transparent',
                        )}
                        key={starIndex}
                      />
                    ))}
                  </div>

                  {testimonial.content ? (
                    <p {...editable(testimonial, 'content')} className="text-foreground my-4">
                      {testimonial.content}
                    </p>
                  ) : null}

                  <div className="flex items-center gap-2">
                    <Avatar className="ring-foreground/10 size-6 border border-transparent shadow ring-1">
                      <AvatarImage alt={name} src={testimonial.avatarUrl ?? undefined} />
                      <AvatarFallback>{name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div
                      {...editable(testimonial, 'name')}
                      className="text-foreground text-sm font-medium"
                    >
                      {name}
                    </div>
                    {testimonial.role ? (
                      <>
                        <span aria-hidden className="bg-foreground/25 size-1 rounded-full" />
                        <span
                          {...editable(testimonial, 'role')}
                          className="text-muted-foreground text-sm"
                        >
                          {testimonial.role}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
