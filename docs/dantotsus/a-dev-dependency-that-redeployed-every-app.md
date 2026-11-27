---
date: 2026-10-10
introduced-at: conception
detected-at: operator-deploy
severity: medium
related-pr: '#151'
fix-commits: [21a850ab, self]
eradication-level: 1
time-to-detect: minutes
tags: [ci, github-actions, pnpm, deploy]
eradication-paths: [scripts/deploy/synthesized-output.core.ts, scripts/deploy/synthesized-output.ts, scripts/deploy/apps-whose-output-changed.ts, .github/workflows/deploy.yml, .github/workflows/preview.yml]
zone: .github/path-filters.yml
recurs: none (the earlier entry ran too few app suites on a bump; this one deployed every app on a change that touched none)
---

# A dev dependency that redeployed every app

## User impact

The operator was the user. PR #151 added Playwright as a dev dependency of `apps/pragma` only. Its preview run deployed `banana-rush` too, and its merge deployed all six apps to prod. No visitor saw a difference, because five of the six deploys shipped the same bytes. The operator asked: « Why does a development dep launch a redeploy of all apps? »

| | Seen | Expected |
| --- | --- | --- |
| Merge of PR #151 | Six prod deploys | One, `pragma`, or none, since a dev dependency ships nothing |

## Causal chain

- Merging a dev dependency of one app deployed all six apps.
  - The change touched `pnpm-lock.yaml` and `pnpm-workspace.yaml`, which match the `deps` key of `.github/path-filters.yml`.
    - `deploy.yml` and `preview.yml` treated `deps` as a fan-out to every app.

      ```sh
      # deploy.yml after 21ed4b0b4
      if jq -e 'index("infra") or index("deps")' <<<"$CHANGES" >/dev/null; then  # ❌ any lockfile change means every app
      ```

      - Commit `21ed4b0b4` (2026-08-20, written by an agent) added that fan-out as the fix of [`a-dependency-bump-that-no-app-filter-could-see.md`](./a-dependency-bump-that-no-app-filter-could-see.md), where a React bump had deployed nothing. The entry it shipped with predicted this cost: "a one-line catalog edit is now four deploys."
        - The workflows decide what to deploy from which source files changed, not from what each app would ship. A lockfile is one file shared by every app, so a rule over changed files could only answer "none" or "all". (Method)

## Root cause of occurrence

*Thought the apps a dependency change reaches can only be read from the changed file's path, actually the lockfile records, per app, the full set of versions it resolves.*

Method. The fix after it read that graph, and the input rules kept growing. `dependency-closure.core.ts` came with PR #154, `check-only-change.core.ts` with PR #168 for check-only scripts in a `package.json`, and `comment-only-change.core.ts` with PR #423 for comment-only edits (measured with `git log --diff-filter=A`). Each one teaches the deploy step one more kind of change that ships nothing. By the replay below, an eslint bump still deploys all six apps. The process asks "what changed in the inputs" each time, when the question is "what would ship".

## Detection failure causes

- **CI:** an extra deploy is a success, so nothing fails and each run is green.
- **Code review:** the fan-out was the reviewed fix for the opposite defect, so it read as deliberate.
- **Operator:** saw it on the deploy list and asked.

## Countermeasure

The workflows ask the lockfile which apps moved. `dependency-closure.core.ts` (100% coverage and mutation score) parses the lockfile, walks each app's importer, the workspace packages it links and every snapshot reachable from them. It digests the result with the root importer, the lockfile settings, `pnpm-workspace.yaml` without its catalogs and the root `packageManager`, `pnpm` and `engines` fields. An app deploys when its digest differs from the base. Anything the script cannot read falls back to every app.

## Eradication

**Type:** code diff (level 1 — structural impossibility)

**Reference:** PR #154 · commit `e4e34d2` digested each app's lockfile
closure. It still deployed all six apps on an eslint bump, because the root
importer is in every closure. The commit adding this paragraph replaced the
closure with the deploy's own output.

`deploy.yml` and `preview.yml` no longer classify changed files. `detect`
takes the `dorny/paths-filter` keys as candidates only (every app when
`infra` or `deps` matched), then runs
`scripts/deploy/apps-whose-output-changed.ts`, which synthesizes each
candidate with its own `synth` script at the base commit and at the head, and
keeps the apps whose `*.template.json` or `*.assets.json` differ. The
templates name every Lambda and site asset by its content hash, so a byte that
reaches a bucket or a function changes the digest, and a byte that does not
leaves it alone. The synthesis drops `GITHUB_SHA` and `SENTRY_AUTH_TOKEN`, so
the release label every prod Lambda carries cannot make two commits differ.
An app that fails to synthesize on either side counts as changed, and a
failure of the script deploys every candidate, so the comparison can only
remove work. `scripts/pr/deploy-fanout.ts` runs the same comparison, so the
prediction and the merge agree.

This deleted `check-only-change.core.ts`, `drop-check-only-changes.ts`,
`dependency-closure.core.ts` and `apps-with-changed-dependencies.ts`, with
their tests: 1,026 lines and three hand-kept lists (check-only script names,
`TOOLING_FILE_PATTERN`, `PREVIEW_ONLY_FILE_PATTERN`). No new kind of harmless
change needs a new exception.

**Proof it can fail:** with a `lint` script rewrite, a README line, a test
edit and a new dev dependency in `apps/pragma`, the script printed `[]` (base
and head digest `33ae714f…`, measured 2026-11-27). Adding one changed
translation string to `apps/pragma/site/src/i18n/en.json` on top made it print
`["pragma"]` (head `3c2aeb6c…`). The pure half,
`synthesized-output.core.ts`, is at 100% coverage and mutation score.

**Cost, measured locally on 2026-11-27:** `pnpm build` plus `cdk synth --all`
took 10 s (borso-fr) to 21 s (pragma) per app and per commit, 110 s for all
seven apps at one commit, on a 4-core sandbox. With other agents loading the
same machine to about 20, one app at two commits took 142 s to 186 s and all
seven 625 s. GitHub runner timings are unknown until the first run.

**Replayed on PR #411** (`458e886c4`), which added the root dev dependency
`unbash` and deleted unused functions in five apps:
`deploy-fanout.ts 458e886c4^1 458e886c4` printed banana-rush, borso-fr,
pragma and talos, and dropped borsouvertures, last-loop-lepin and skull-king
(measured, 384 s for both commits). The closure rule had every app's digest
move, because the root importer is in each one.

**Sibling defects swept:** `ci.yml` keeps the full fan-out on purpose: a
dependency change should still run every suite.
