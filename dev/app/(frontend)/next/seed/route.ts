import { seed, seedHome } from '@/seed'
import config from '@payload-config'
import { headers } from 'next/headers'
import { getPayload } from 'payload'

export const maxDuration = 60 // This function can run for a maximum of 60 seconds

export async function POST(request: Request): Promise<Response> {
  const payload = await getPayload({ config })
  const requestHeaders = await headers()

  // Authenticate by passing request headers
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return new Response('Action forbidden.', { status: 403 })
  }

  try {
    if (new URL(request.url).searchParams.get('replace') === 'home') {
      await seedHome(payload, { revalidate: true })
    } else {
      await seed(payload, { revalidate: true })
    }

    return Response.json({ success: true })
  } catch (e) {
    payload.logger.error({ err: e, message: 'Error seeding data' })
    return new Response('Error seeding data.', { status: 500 })
  }
}
