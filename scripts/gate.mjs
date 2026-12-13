import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import semver from 'semver'

export function isVersionMerge({ before, after, changes, pulls, repository, sha }) {
  if (before === after) return false
  assert(
    semver.valid(after) === after && !semver.prerelease(after) && semver.gt(after, before),
    'Expected a stable version increase',
  )
  assert(changes.includes('M\tpackage.json'))
  assert(changes.some((line) => /^[AM]\tCHANGELOG\.md$/.test(line)))
  const removed = /^D\t\.changeset\/(?!README\.md$)[^/]+\.md$/
  assert(
    changes.some((line) => removed.test(line)),
    'No consumed changeset',
  )
  assert(
    changes.every(
      (line) =>
        removed.test(line) || /^[AM]\t(package\.json|pnpm-lock\.yaml|CHANGELOG\.md)$/.test(line),
    ),
    'Unexpected release files',
  )
  const merged = pulls.find(
    (pr) =>
      pr.merged_at &&
      pr.merge_commit_sha === sha &&
      pr.base.ref === 'main' &&
      pr.head.ref === 'changeset-release/main' &&
      pr.head.repo?.full_name === repository &&
      pr.user.login === 'github-actions[bot]',
  )
  assert(merged, 'Expected the merged Changesets PR')
  const decisions = new Map()
  for (const review of merged.reviews) {
    if (['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) {
      decisions.set(review.user.login, review)
    }
  }
  assert(
    [...decisions.values()].some(
      (review) =>
        review.state === 'APPROVED' &&
        review.commit_id === merged.head.sha &&
        ['OWNER', 'MEMBER', 'COLLABORATOR'].includes(review.author_association),
    ),
    'Expected maintainer approval on the final version PR commit',
  )
  return true
}

if (import.meta.main) {
  const { BEFORE, GITHUB_OUTPUT, GITHUB_REPOSITORY: repository, GITHUB_SHA: sha } = process.env
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' })
  const manifest = (ref) => JSON.parse(git('show', ref + ':package.json'))
  const before = manifest(BEFORE).version
  const after = manifest(sha).version
  if (before !== after) {
    const changes = git('diff', '--name-status', '--no-renames', BEFORE, sha).trim().split('\n')
    const pulls = JSON.parse(
      execFileSync('gh', ['api', 'repos/' + repository + '/commits/' + sha + '/pulls'], {
        encoding: 'utf8',
      }),
    )
    assert.deepEqual(
      manifest(sha),
      { ...manifest(BEFORE), version: after },
      'Only version may change in the release manifest',
    )
    for (const pr of pulls) {
      pr.reviews = JSON.parse(
        execFileSync(
          'gh',
          [
            'api',
            '--paginate',
            '--slurp',
            'repos/' + repository + '/pulls/' + pr.number + '/reviews',
          ],
          { encoding: 'utf8' },
        ),
      ).flat()
    }
    if (isVersionMerge({ after, before, changes, pulls, repository, sha })) {
      appendFileSync(GITHUB_OUTPUT, 'version=' + after + '\nprevious=' + before + '\n')
    }
  }
}
