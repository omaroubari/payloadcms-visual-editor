import config from '@payload-config'
import { getPayload } from 'payload'

import { seed } from '../seed.js'

const payload = await getPayload({ config, disableOnInit: true })

try {
  await seed(payload)
  payload.logger.info('Published the Tailark Dusk homepage at /home.')
} finally {
  await payload.destroy()
}
