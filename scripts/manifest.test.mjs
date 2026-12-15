import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { verifyManifest } from './manifest.mjs'

test('reject missing targets and leaked test files', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const files = [
    ...new Set(
      Object.values(pkg.exports).flatMap((entry) =>
        Object.values(entry).map((path) => path.slice(2)),
      ),
    ),
    'docs/README.md',
    'skills/payloadcms-visual-editing/SKILL.md',
  ]
  verifyManifest(pkg, files)
  for (const target of files) {
    assert.throws(
      () =>
        verifyManifest(
          pkg,
          files.filter((file) => file !== target),
        ),
      /Missing/,
    )
  }
  assert.throws(() => verifyManifest(pkg, [...files, 'dist/example.test.js.map']), /Test artifact/)
})
