# Railflow contributions

Use an Angular-style commit subject in the form `type(scope): summary`. Choose a scope that names the affected part of Railflow. Use an imperative verb, start the summary in lowercase and omit the final period.

- `feat(pool): add spray along the submerged rail`
- `fix(rider): keep the rear foot planted during turns`
- `perf(water): reuse particle buffers between frames`
- `ci(release): publish a changelog after deployment`

Use `docs`, `refactor`, `test`, `build`, `style` or `chore` for other changes. Explain the reason for a change in the body when the subject needs context. Mark incompatible changes with `!` before the colon or a `BREAKING CHANGE:` footer.

## Deployment

A push to `main` runs `npm ci`, `npm test` and `npm run build` with the Node version from `package.json`. GitHub Actions uploads the build to [Railflow](https://railflow.rambutan.hu/) using the repository secret `RAILFLOW_DEPLOY_KEY`. The server limits that key to uploads in the Railflow web directory. The workflow pins the server's public SSH host key.

The workflow checks the live HTML, JavaScript and CSS before publishing a GitHub Release. The first release is `v1.0.0`. After that, the largest change since the highest reachable stable version tag determines the next version.

- **Major** — a breaking change marked with `!`, `BREAKING CHANGE:` or `BREAKING-CHANGE:`.
- **Minor** — a `feat` commit without any breaking changes.
- **Patch** — all other deployments, including fixes, performance improvements and maintenance.

The release tags the deployed commit directly. Retrying the same commit reuses its tag. The changelog covers commits since the previous stable version, or all history for the first release. Release notes live on GitHub and the workflow leaves package files untouched.

Fetch tags and run `node scripts/release-notes.mjs --tag` to preview the version. Omit `--tag` to preview the changelog.
