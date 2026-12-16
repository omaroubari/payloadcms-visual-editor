// Packs the built package into artifacts/package.tgz and checks its contents.
// Run after `pnpm build`.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import { verifyManifest } from './manifest.mjs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
mkdirSync('artifacts', { recursive: true })
const [packed] = JSON.parse(
  execFileSync('npm', ['pack', '--json', '--pack-destination', 'artifacts'], { encoding: 'utf8' }),
)
const files = packed.files.map((file) => file.path)

verifyManifest(pkg, files)
assert(
  files.some((file) => file.startsWith('dist/') && file.endsWith('.css')),
  'Missing compiled CSS',
)
renameSync(join('artifacts', packed.filename), join('artifacts', 'package.tgz'))
console.log('Packed ' + files.length + ' files into artifacts/package.tgz')
