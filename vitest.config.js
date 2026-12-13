import path from 'path'
import { loadEnv } from 'payload/node'
import { fileURLToPath } from 'url'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default defineConfig(() => {
  loadEnv(path.resolve(dirname, './dev'))

  return {
    plugins: [
      tsconfigPaths({
        ignoreConfigErrors: true,
        projects: [path.resolve(dirname, './tests'), path.resolve(dirname, './dev')],
      }),
    ],
    test: {
      exclude: ['dev/e2e.spec.ts', 'tmp/**'],
      environment: 'node',
      hookTimeout: 30_000,
      env: { PAYLOAD_TEST_DB: 'file::memory:' },
      include: ['src/**/*.{test,spec}.{ts,tsx}', 'tests/integration/**/*.{test,spec}.{ts,tsx}'],
      testTimeout: 30_000,
    },
  }
})
