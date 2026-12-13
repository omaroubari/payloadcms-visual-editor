# Releasing payloadcms-visual-editor

## One-time setup

1. In **Settings → Actions → General**, allow Actions, including the pinned GitHub actions and `changesets/action`. Keep the default token read-only and enable **Allow GitHub Actions to create and approve pull requests**. Only the version job requests PR write access. It never approves a PR.
2. Protect `main` with a branch ruleset requiring pull requests, passing `verify` from CI, current approvals and dismissal of stale approvals. Require one approval and restrict bypass. Let the bot update `changeset-release/main` and create `v*` tags. Review workflow and release script changes carefully.
3. Create **Settings → Environments → npm**. Allow deployments only from the selected branch `main`, add a maintainer under **Required reviewers**, and disable admin bypass. Enable prevention of self-review if a second maintainer is available. The environment protects the job that receives the short-lived publishing identity.
4. On npm, open **payloadcms-visual-editor → Settings → Trusted publishing**. Add GitHub Actions with owner `omaroubari`, repository `payloadcms-visual-editor`, workflow filename `release.yml` (no directory), and environment `npm`. Allow publishing. Use GitHub-hosted runners. No npm token is needed. After verifying the first release, restrict traditional tokens in the package publishing settings and retire old credentials.

## Contributor and maintainer flow

- For a user-visible change run `pnpm exec changeset`, select the package and bump, and describe the change for users. Commit the generated Markdown file with the feature. Infrastructure-only PRs can omit it. Leave the package version and changelog to Changesets.
- On a merge to main with pending changesets, the version job opens or updates **Version Packages**. Without changesets it does nothing. It has no publish command. The infrastructure merge alone leaves the version unchanged.
- Inspect the version, consumed changesets and changelog. Approve the Actions run if GitHub requests it for a bot-created PR. Wait for CI. An owner, member or collaborator must **approve the final commit** in the PR review UI. Reapprove after updates. Merge the bot PR when ready using squash or a merge commit.
- The release workflow checks the merge SHA, PR identity, review, stable version increase and allowed diff. It repeats CI at the merged commit. Review the run and approve the `npm` deployment. The publish job downloads the verified npm tarball, uses OIDC with provenance, then creates the GitHub release and its `v<version>` tag at the merged SHA. Check npm latest, provenance and the GitHub tag before starting another release.

## Local validation

CI runs in the official Playwright image with browsers preinstalled. When upgrading `@playwright/test`, update the matching image tag and digest in `ci.yml`.

Use Node 24.17.0 with its bundled npm and pnpm 11.18.0. The pnpm lockfile drives CI. Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test:release
pnpm test:unit
pnpm test:int
pnpm exec playwright install chromium --only-shell
pnpm test:e2e
pnpm build
pnpm check:package
```

- ESLint tracks existing violations per file and rule in `eslint-suppressions.json`. Increases fail CI. After fixing existing errors, use `pnpm exec eslint --prune-suppressions` and review the reduction. Keep the baseline shrinking.
- Vitest runs source tests and the integration suite under `tests/integration` with in-memory SQLite. Playwright runs `tests/e2e` serially against a fresh SQLite file and its own Next server on 127.0.0.1 port 3197. A busy port fails the run. Legacy specs under `dev` are outside these suites. Local development continues to resolve source through the dev TypeScript paths.
- Release tests run Changesets in a temporary directory and simulate review, publication and retry decisions. They do not publish. Package verification checks both packers, installs the npm archive into a temporary project, checks public imports and declarations, and bundles the client with esbuild and Sass. The verified file is `artifacts/package.tgz`.
- Local tests cannot establish hosted workflow permissions, environment approval or npm trust. Verify those in Actions and npm during the first approved release.

## Recovery

Use **Re-run failed jobs** on the original release run to retain its verified artifact and commit. Fix permissions or trust settings first. An existing npm version must match the archive's SHA-512 integrity. A matching version skips upload and permits a missing GitHub release to be completed. A matching tag must point to the same commit. A complete release is a no-op.

Stop on conflicting integrity, an unexpected tag, an unapproved merge, or an unexpected previous npm latest. Inspect the PR reviews, run artifact, npm version metadata and GitHub refs. Never retarget a release tag or replace published bytes. If the artifact has expired, compare rebuilt integrity before recovery. For a bad published package, ship a correction through a new changeset. For a rejected version merge before publication, revert the version change via review to restore the changeset, then regenerate and review the version PR. The gate rejects the rollback push itself because it decreases the version. A subsequent ordinary main merge runs the version job again.

See [Changesets](https://github.com/changesets/action), [GitHub token event behavior](https://docs.github.com/en/actions/concepts/security/github_token), [deployment environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) and [npm trusted publishers](https://docs.npmjs.com/trusted-publishers/).
