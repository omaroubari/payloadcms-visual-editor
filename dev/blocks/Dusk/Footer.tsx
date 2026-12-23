import type { FooterBlock } from '@/payload-types'

import { CMSLink } from '@/components/cms-link'
import { editable } from 'payloadcms-visual-editor'

import { LogoIcon } from './Logo'
import { Newsletter } from './Newsletter'

export function Footer(block: FooterBlock) {
  return (
    <footer className="mx-auto max-w-7xl space-y-16 px-6 pt-32 pb-16" id="company">
      <div className="grid grid-cols-2 gap-x-3 gap-y-12 sm:grid-cols-4 lg:grid-cols-5">
        <div className="max-lg:col-span-full">
          <a aria-label="Back to top" className="inline-flex" href="#top">
            <LogoIcon uniColor />
          </a>
        </div>
        {block.items.map((group, index) => (
          <div className="text-sm wrap-anywhere" key={group.id}>
            <h3 {...editable(group, 'heading')} className="font-medium">
              {group.heading}
            </h3>
            <ul className="mt-4 space-y-4">
              {group.links.map(({ id, link }) => (
                <li key={id}>
                  <CMSLink
                    {...link}
                    appearance="inline"
                    className="text-muted-foreground hover:text-primary transition-colors duration-150"
                    labelAttrs={editable(link, 'label')}
                  />
                </li>
              ))}
            </ul>
            {index === block.items.length - 1 && <Newsletter />}
          </div>
        ))}
      </div>
      <p {...editable(block, 'copyright')} className="text-muted-foreground text-sm">
        {block.copyright}
      </p>
    </footer>
  )
}
