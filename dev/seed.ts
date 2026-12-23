import type { Payload } from 'payload'

import path from 'node:path'
import { fileURLToPath } from 'node:url'

import type { Page } from './payload-types.js'

import { blockRichText } from './helpers/blockRichText.js'
import { devUser } from './helpers/credentials.js'

type SeedOptions = {
  preserveHome?: boolean
  revalidate?: boolean
}

export const seed = async (payload: Payload, options: SeedOptions = {}) => {
  const { totalDocs } = await payload.count({
    collection: 'users',
    where: {
      email: {
        equals: devUser.email,
      },
    },
  })

  if (!totalDocs) {
    await payload.create({
      collection: 'users',
      data: devUser,
    })
  }

  await seedHome(payload, options)

  const postsCount = await payload.count({
    collection: 'posts',
    where: {
      slug: {
        equals: 'non-draft-post',
      },
    },
  })

  if (!postsCount.totalDocs) {
    await payload.create({
      collection: 'posts',
      data: {
        slug: 'non-draft-post',
        excerpt: 'This post is saved directly because it does not use drafts.',
        title: 'Non Draft Post',
      } as never,
    })
  }
}

const dirname = path.dirname(fileURLToPath(import.meta.url))
export async function seedHome(payload: Payload, { preserveHome, revalidate }: SeedOptions = {}) {
  const {
    docs: [home],
  } = await payload.find({
    collection: 'pages',
    depth: 0,
    draft: true,
    limit: 1,
    where: {
      slug: {
        equals: 'home',
      },
    },
  })

  if (home && preserveHome) {
    return
  }
  const media = async (filename: string) => {
    const {
      docs: [existing],
    } = await payload.find({
      collection: 'media',
      limit: 1,
      where: { filename: { equals: filename } },
    })
    if (existing) {
      return existing.id
    }
    const upload = await payload.create({
      collection: 'media',
      data: {},
      // A fresh demo database can share its upload directory with a previous seed.
      filePath: path.resolve(dirname, 'seed-assets', filename),
      overwriteExistingFiles: true,
    })
    return upload.id
  }
  const inbox = await media('dusk-mail.png')
  const link = (label: string, url: string, appearance: 'default' | 'outline' = 'default') => ({
    link: { type: 'custom' as const, appearance, label, url },
  })
  const group = (heading: string, labels: string[]) => ({
    heading,
    links: labels.map((label) => link(label, '#')),
  })
  const homePageData: Pick<Page, '_status' | 'hero' | 'layout' | 'slug' | 'title'> = {
    slug: 'home',
    _status: 'published',
    hero: {
      type: 'highImpact',
      announcement: 'Introducing Tailark CRM 1.0',
      heading: 'One CRM. Every customer.',
      links: [link('Get Started', '#pricing'), link('Talk to sales', '#company', 'outline')],
      media: inbox,
      subheading:
        'Leads, deals, tasks, and conversations — all through a single unified CRM. Start selling in seconds.',
    },
    layout: [
      { blockType: 'logoCloud', caption: 'Powering the best teams' },
      {
        blockType: 'workspace',
        description:
          'Tailark keeps pipeline, conversations, tasks, and account history connected so teams can spot the next best move.',
        header: blockRichText('Workspace for every customer relationship.', null),
        items: [
          {
            richText: blockRichText(
              'Fast.',
              'Move from signal to follow-up without losing context.',
              'h3',
            ),
          },
          {
            richText: blockRichText(
              'Powerful.',
              'Unify pipeline, tasks, and account history.',
              'h3',
            ),
          },
        ],
        media: inbox,
      },
      {
        blockType: 'integrations',
        header: blockRichText('Your stack, connected.', 'Git sync or AI agents, your way.'),
        items: [
          {
            description: 'Ownership changes without resetting the relationship.',
            title: 'Seamless handoffs.',
          },
          {
            description: 'Surface renewals and quiet accounts before they slip.',
            title: 'Proactive alerts.',
          },
          {
            description: 'Sales, success, and support work from one account view.',
            title: 'Shared timeline.',
          },
          {
            description: 'Leaders see risk and momentum without chasing updates.',
            title: 'Forecast clarity.',
          },
        ],
      },
      {
        blockType: 'stats',
        description:
          'Modern sales teams move faster when every account, conversation, and next step lives in one place. Tailark brings pipeline, outreach, and customer history into a focused CRM workspace where reps can spot momentum, prioritize follow-up, and turn relationships into revenue.',
        header: blockRichText('Close more deals.', 'Know every customer signal.'),
        items: [
          { label: 'Deals tracked', value: '21k' },
          { label: 'Customer signals', value: '22m' },
          { label: 'Sales teams', value: '+500' },
        ],
      },
      {
        activity: blockRichText(
          'Account activity, mapped globally.',
          'See where deals are moving and which regions your team should prioritize next.',
          'h3',
        ),
        blockType: 'pipeline',
        conversation: blockRichText(
          'Every conversation in one thread.',
          'Email, chat, and support history stay on the account so nobody works from memory.',
          'h3',
        ),
        header: blockRichText('See the whole pipeline.', 'Activity and health in one view.'),
        health: blockRichText(
          'Pipeline health, updated in real time.',
          'Spot stalled deals and weak engagement before they slip past quarter end.',
          'h3',
        ),
        label: 'Uptime',
        value: '99.99%',
      },
      {
        blockType: 'pricing',
        header: blockRichText('Pricing', 'that Scales with you'),
        items: [
          {
            name: 'Starter',
            benefits: 'Basic Analytics Dashboard\n5GB Cloud Storage\nEmail and Chat Support',
            description: 'For solo developers',
            link: { type: 'custom', appearance: 'outline', label: 'Get Started', url: '#cta' },
            price: '$19',
          },
          {
            name: 'Pro',
            benefits:
              'Everything in Free Plan\n5GB Cloud Storage\nEmail and Chat Support\nAccess to Community Forum\nSingle User Access\nAccess to Basic Templates\nMobile App Access\n1 Custom Report Per Month\nMonthly Product Updates\nStandard Security Features',
            description: 'For ambitious founders',
            link: { type: 'custom', appearance: 'default', label: 'Get Started', url: '#cta' },
            price: '$59',
          },
          {
            name: 'Startup',
            benefits:
              'Everything in Pro Plan\n10GB Cloud Storage\nEmail and Chat Support\n12 Custom Report Per Month\nMonthly Product Updates\nStandard Security Features',
            description: 'For growing businesses',
            link: { type: 'custom', appearance: 'outline', label: 'Get Started', url: '#cta' },
            price: '$99',
          },
          {
            name: 'Enterprise',
            benefits:
              'Everything in Startup Plan\nUnlimited Cloud Storage\nUnlimited User Access\nDaily Product Updates',
            description: 'For large organizations',
            link: { type: 'custom', appearance: 'outline', label: 'Get Started', url: '#cta' },
            price: '$299',
          },
        ],
      },
      {
        blockType: 'faqs',
        header: blockRichText('Frequently Asked Questions', null),
        items: [
          {
            answer:
              'Standard shipping takes 3-5 business days, depending on your location. Express shipping options are available at checkout for 1-2 business day delivery.',
            question: 'How long does shipping take?',
          },
          {
            answer:
              'We accept all major credit cards (Visa, Mastercard, American Express), PayPal, Apple Pay, and Google Pay. For enterprise customers, we also offer invoicing options.',
            question: 'What payment methods do you accept?',
          },
          {
            answer:
              'You can modify or cancel your order within 1 hour of placing it. After this window, please contact our customer support team who will assist you with any changes.',
            question: 'Can I change or cancel my order?',
          },
          {
            answer:
              "Yes, we ship to over 50 countries worldwide. International shipping typically takes 7-14 business days. Additional customs fees may apply depending on your country's import regulations.",
            question: 'Do you ship internationally?',
          },
          {
            answer:
              'We offer a 30-day return policy for most items. Products must be in original condition with tags attached. Some specialty items may have different return terms, which will be noted on the product page.',
            question: 'What is your return policy?',
          },
        ],
        supportLink: link('customer support team', '#company').link,
        supportText: "Can't find what you're looking for? Contact our",
      },
      {
        blockType: 'cta',
        header: blockRichText('Build Software businesses can rely on', null),
        links: [link('Get Started', '#pricing'), link('Get a Demo', '#company', 'outline')],
      },
      {
        blockType: 'footer',
        copyright: '© Tailark 2025 - Present',
        items: [
          group('Product', ['Security', 'Customization', 'Enterprise', 'Partners']),
          group('Company', ['About', 'Customers', 'Enterprise', 'Partners', 'Jobs']),
          group('Legal', ['Licence', 'Privacy Policy', 'Terms of Service', 'Cookie Policy']),
          group('Community', ['GitHub', 'Discord', 'Slack', 'X / Twitter']),
        ],
      },
    ],
    title: 'Home',
  }
  // Next.js cache invalidation is available only inside a request.
  const context = { disableRevalidate: !revalidate }
  if (home) {
    await payload.update({ id: home.id, collection: 'pages', context, data: homePageData })
  } else {
    await payload.create({
      collection: 'pages',
      context,
      data: homePageData,
    })
  }
}
