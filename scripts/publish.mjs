import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export function publicationPlan({ integrity, published, ref, release, sha }) {
  if (ref) assert.equal(ref.object.sha, sha, 'Tag belongs to a different commit')
  if (release)
    assert(ref && !release.draft && !release.prerelease, 'Unexpected GitHub release state')
  if (published) assert.equal(published.dist.integrity, integrity, 'npm tarball differs')
  else assert(!ref && !release, 'GitHub release state exists without npm')
  return { publish: !published, release: !release }
}

async function get(url, token) {
  const response = await fetch(url, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  })
  if (response.status === 404) return null
  assert(response.ok, url + ' returned ' + response.status)
  return response.json()
}

if (import.meta.main) {
  const { GH_TOKEN, GITHUB_REPOSITORY, GITHUB_SHA: sha, VERSION } = process.env
  const archive = 'artifacts/package.tgz'
  const pkg = JSON.parse(
    execFileSync('tar', ['-xOzf', archive, 'package/package.json'], { encoding: 'utf8' }),
  )
  assert.equal(pkg.name, 'payloadcms-visual-editor')
  assert.equal(pkg.version, VERSION)
  const tag = 'v' + VERSION
  const api = 'https://api.github.com/repos/' + GITHUB_REPOSITORY
  const registry = 'https://registry.npmjs.org/' + pkg.name
  const integrity = 'sha512-' + createHash('sha512').update(readFileSync(archive)).digest('base64')
  const [published, ref, release] = await Promise.all([
    get(registry + '/' + VERSION),
    get(api + '/git/ref/tags/' + tag, GH_TOKEN),
    get(api + '/releases/tags/' + tag, GH_TOKEN),
  ])
  const plan = publicationPlan({ integrity, published, ref, release, sha })
  if (plan.publish) {
    const current = await get(registry + '/latest')
    assert.equal(current?.version, process.env.PREVIOUS, 'Check npm latest before proceeding')
    execFileSync(
      'npm',
      ['publish', archive, '--access', 'public', '--provenance', '--ignore-scripts'],
      { stdio: 'inherit' },
    )
  }
  if (plan.release) {
    execFileSync('gh', ['release', 'create', tag, '--target', sha, '--generate-notes'], {
      stdio: 'inherit',
    })
  }
}
