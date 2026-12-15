import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { isVersionMerge } from './gate.mjs'
import { verifyManifest } from './manifest.mjs'
import { publicationPlan } from './publish.mjs'

test('reject missing targets, leaked test files, Sass sources and engines', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
  const files = [
    ...new Set(
      Object.values(pkg.exports).flatMap((entry) =>
        Object.values(entry).map((path) => path.slice(2)),
      ),
    ),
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
  assert.throws(() => verifyManifest(pkg, [...files, 'dist/styles.module.scss']), /Uncompiled Sass/)
  assert.throws(() => verifyManifest({ ...pkg, engines: { node: '>=24' } }, files), /devEngines/)
})

test('dry run with no changeset and a simulated version PR', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'editor-version-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  mkdirSync(join(cwd, '.changeset'))
  for (const file of ['package.json', '.changeset/config.json']) copyFileSync(file, join(cwd, file))
  const version = () => JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')).version
  const run = () =>
    execFileSync(resolve('node_modules/.bin/changeset'), ['version'], { cwd, encoding: 'utf8' })
  const before = version()
  // Changesets 3 exits with status 1 when there is nothing to version.
  assert.throws(run, (error) => error.status === 1 && /No unreleased changesets/.test(error.stdout))
  assert.equal(version(), before)
  assert(!isVersionMerge({ before, after: version() }))
  writeFileSync(
    join(cwd, '.changeset/example.md'),
    '---\n"payloadcms-visual-editor": patch\n---\n\nExample fix\n',
  )
  run()
  const after = version()
  assert.match(readFileSync(join(cwd, 'CHANGELOG.md'), 'utf8'), /Example fix/)
  const pr = {
    base: { ref: 'main' },
    reviews: [
      {
        commit_id: 'final',
        user: { login: 'owner' },
        state: 'APPROVED',
        author_association: 'OWNER',
      },
    ],
    head: { sha: 'final', ref: 'changeset-release/main', repo: { full_name: 'owner/repo' } },
    merge_commit_sha: 'abc',
    merged_at: 'today',
    user: { login: 'github-actions[bot]' },
  }
  const input = {
    after,
    before,
    changes: ['M\tpackage.json', 'A\tCHANGELOG.md', 'D\t.changeset/example.md'],
    pulls: [pr],
    repository: 'owner/repo',
    sha: 'abc',
  }
  assert(isVersionMerge(input))
  assert.throws(() => isVersionMerge({ ...input, pulls: [{ ...pr, reviews: [] }] }), /approval/)
  assert.throws(
    () => isVersionMerge({ ...input, pulls: [{ ...pr, head: { ...pr.head, sha: 'new' } }] }),
    /approval/,
  )
  assert.throws(() => isVersionMerge({ ...input, pulls: [] }))
  assert.throws(() => isVersionMerge({ ...input, sha: 'wrong' }))
  assert.throws(() => isVersionMerge({ ...input, changes: [...input.changes, 'M\tsrc/index.ts'] }))
})

test('resume without republishing and stop on conflicting state', () => {
  const initial = { integrity: 'hash', sha: 'abc' }
  const uploaded = { ...initial, published: { dist: { integrity: 'hash' } } }
  const tagged = { ...uploaded, ref: { object: { sha: 'abc' } } }
  assert.deepEqual(publicationPlan(initial), { publish: true, release: true })
  assert.deepEqual(publicationPlan(uploaded), { publish: false, release: true })
  assert.deepEqual(publicationPlan(tagged), { publish: false, release: true })
  assert.deepEqual(publicationPlan({ ...tagged, release: {} }), { publish: false, release: false })
  assert.throws(() => publicationPlan({ ...tagged, sha: 'wrong' }))
  assert.throws(() => publicationPlan({ ...uploaded, integrity: 'wrong' }))
})
