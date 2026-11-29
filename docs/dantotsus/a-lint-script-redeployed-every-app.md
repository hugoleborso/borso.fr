---
date: 2026-10-12
introduced-at: conception
detected-at: operator-deploy
severity: low
related-pr: '#155'
fix-commits: [0e0d2acf, self]
eradication-level: 1
time-to-detect: minutes
tags: [ci, github-actions, deploy, pnpm]
eradication-paths: [scripts/deploy/synthesized-output.core.ts, scripts/deploy/synthesized-output.ts, scripts/deploy/apps-whose-output-changed.ts, .github/workflows/deploy.yml, .github/workflows/preview.yml]
zone: .github/path-filters.yml
recurs: [a-dev-dependency-that-redeployed-every-app]
---

# A lint script that redeployed every app

## User impact

PR #155 rewrote one line in eight `package.json` files: the `lint` script,
now `../../scripts/lint-workspace.sh`. The operator asked why changing a
script in `package.json` triggers a deploy, and whether it needs to.

| | Seen | Expected |
| --- | --- | --- |
| PR #155's previews | every app rebuilt | no preview rebuilt |
| PR #155's merge | all six apps redeployed to production with code identical to what ran | no deploy |

## Causal chain

- The merge of PR #155 deployed all six apps.
  - The path filter matched every app key and the `infra` key.
    - Each app's key is `apps/<slug>/**`, which matches its `package.json`. The `infra` key is `infra/cdk/**`, which matches `infra/cdk/package.json`, and a matched `infra` key fans out to every app.

      ```yaml
      # .github/path-filters.yml
      #   - One per app: `<slug>: 'apps/<slug>/**'`. When a PR touches paths
      #     matching this filter, only that app gets deployed.
      ```

      - Commit `56258c2b0` (2026-05-02, an agent) chose to decide each deploy by the paths a change touches. (Method)
        - Each later case that a path cannot judge got an exception beside the filter. PR #154 taught the `deps` key to ask the lockfile. That answered the `deps` key only, and PR #155's manifests also matched the app and `infra` keys.

## Root cause of occurrence

*Thought a change under a deployed app's folder changes the deployment,
actually a `package.json` edit confined to scripts the deploy never runs leaves
the build identical, and only the manifest's content can say so.*

Method. The deploy decision rests on paths, and `dorny/paths-filter` answers
"which paths changed", never "what the deploy reads". Every recurrence adds an
exception to that method rather than changing it. This entry is the second
(`a-dev-dependency-that-redeployed-every-app` was the first). Four exceptions
now sit beside the filter: the script names, `TOOLING_FILE_PATTERN` and
`PREVIEW_ONLY_FILE_PATTERN` in `check-only-change.core.ts`, and
`comment-only-change.core.ts`, added by `18653a2ca` (#423, 2026-11-27), which
treats a script file as inert when oxc-parser reads the same program before and
after.

## Detection failure causes

- **CI:** the deploys succeeded, so nothing was red. The cost is CI minutes and six production deploys of unchanged code.
- **Review:** the workflow comments describe the `infra` fan-out as intended, which it is for a construct change, so a reader saw the designed behaviour.

## Countermeasure

None for #155 itself. Its deploys were harmless and already done.

## Eradication

**Type:** code diff (level 1 — structural impossibility)

**Reference:** PR #168 · commit `20475f41` dropped check-only keys by a list of
script names. The commit adding this paragraph replaced the list with the
deploy's own output.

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

CI is left unchanged on purpose: a changed `test` or `lint` script still runs
the app's suites, which is exactly when they should run.
