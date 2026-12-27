# Technical validation — Friction inventory of PR #618

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none)
- Branch: claude/lessons-from-pr-618
- Base: 6991716fc03980bcd7ab30e31dd444f260a10d70
- Run at: 2026-12-27T17:27:30+00:00
- Round: 1
- Reviewed: 9599c5be36590daabb098586b7b4c1468aad085e
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/pragma (stack tests), @borso/infra (one test), root tooling (`scripts/`, `.husky/`, `.github/workflows/preview.yml`)

The rows come from the `dantotsu:`, `refactor:` and `fixed:` decisions of the inventory. The `no-op` and `merge` rows change nothing here and have no row. The `fixed:` rows shipped in #617 and #618 before the base, so they are checked for existence only. No use case is routed to `/visual-validation`, because no site file changed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, Root 1, dantotsu | Each push names the files on which another recent branch conflicts, and never refuses | .husky/pre-push:101, scripts/branches-in-conflict.sh:15-23 | `scripts/branches-in-conflict.sh >&2 \|\| true`; `files=$(git merge-tree --write-tree --name-only --no-messages HEAD "$tip" \| sed 1d \| grep -xF "$own_code" …)`. It ran here in 1.2 s, exit 0, and `gh api` answered | PASS |
| A02 | Row 01, header of the script ("Name each **other** branch") | Only another session's branch is named | scripts/branches-in-conflict.sh:15 | `git for-each-ref --no-merged HEAD --no-contains HEAD refs/remotes/origin/claude` leaves out the branch's own remote ref only while that ref is an ancestor of HEAD. Failing case, run in a scratch repository: on `claude/mine`, commit `one` in `apps/x.ts`, push, change the same line to `two` with `git commit --amend`, push again. It prints `[same-files] origin/claude/mine, not merged, conflicts with this branch in: apps/x.ts`. Expected: nothing. A rebase that rewrites the same lines leaves the old tip unmerged in the same way (inferred). The session is told that another one builds its own work. The fix is to skip the ref of the current branch | FAIL (blocking) |
| A03 | Row 01, `/route` | The question is asked by hand of the branches of the last two days alone | .claude/skills/route/SKILL.md:22 | `per branch of the last two days. The spec names it, so the plan gets a slice joining them` | PASS |
| A04 | Row 02, Root 2 | A preview cloned from production is never seeded by a deploy | .github/workflows/preview.yml:368 | `if grep -q 'cloneFromSchema' "apps/${APP}/cdk/lib/stack.ts"; then … exit 0`. The step's own script, run with a stub `curl`, made no call for last-loop-lepin and pragma, and still seeded borsouvertures and mois-des-darons | PASS |
| A05 | Row 03, Root 2 | A preview always holds the test organiser, beside the production list | apps/last-loop-lepin/cdk/lib/stack.ts:125 | `ORGANISER_BOOTSTRAP_EMAILS: [PREVIEW_ORGANISER_EMAIL, props.organiserBootstrapEmails ?? []].flat().join(',')`. `cdk.ts` turns an empty setting into `undefined`, and the production branch is unchanged | PASS |
| A06 | Row 04, Root 2 | `registration-open` starts from a removed edition | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:161 | `await removeEditions(editions.filter(({ slug }) => slug === REGISTRATION_EDITION_SLUG));` | PASS |
| A07 | Row 04 | It starts from the default settings | apps/last-loop-lepin/api/src/__test/test-seed.service.ts:167 | `...buildDefaultEditionSettings(REGISTRATION_EDITION_SLUG),` replaces `...existing` | PASS |
| A08 | Row 06, Root 3 | The setup every CDK test shares turns bundling off once | scripts/vitest-cdk-outdir-teardown.js:10 | `process.env.CDK_CONTEXT_JSON = JSON.stringify({ 'aws:cdk:bundling-stacks': [] });` The two local switches in Pragma's stack tests are removed | PASS |
| A09 | Root 3 | The `infra/cdk` tests that read a bundle ask for it by name | infra/cdk/test/unit/lambda-api.test.ts:36 | `new App({ postCliContext: { [BUNDLING_STACKS]: ['**'] } })` | PASS |
| A10 | Root 3, *What this sweep drops* | CI still builds every bundle | .github/workflows/ci.yml:229 | `- run: pnpm --filter "@borso-app/*" run synth` | PASS |
| A11 | Rows 07, 08, 09, 11, 13, 22 | Fixed by the commits named | commit objects | `22d2820df`, `12a67eb27`, `ed4bbb1e8`, `9ac3ce80f`, `f454f032b`, `9a2140d8e` and `0a09c971c` all exist, with subjects that match. `apps/pragma/test/one-member-alone.test.ts` exists, and `KeptEdition` is imported by `registration.repository.ts:3` | PASS |
| A12 | Row 24 | Standard 04 holds the rule on deletions in Pragma | docs/standards/04-backend-architecture.md:239 | `In Pragma, a deletion is the exception. It goes through over a change its author` | PASS |
| A13 | Proof, line 1 | The tips of 04:02 name four files | replay | `git merge-tree --write-tree --name-only 1f8bb4701 bfc1987c6` lists eleven files. Four of them are in Last Loop: `admin-errors.core.ts`, `en.json`, `fr.json` and `editions.ts`, the ones the dantotsu names. The seven others are in Pragma. That the script's filter removes those seven was not replayed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | `test-seed.service.ts`, `runner.service.ts` and `cdk/lib/stack.ts`, each read in full, against the bullets their layers fall under | No finding. `clearEditionRunners` is removed with its last caller, and the comments added state a reason | PASS |
| B02 | An accepted decision still describes the code (the defect of `docs/dantotsus/the-commit-that-reversed-an-adr-without-touching-it.md`) | `grep deleteAllDomainRows docs/adr` | `docs/adr/2026-08-09T1654-pragma-previews-clone-production.md:69-73` still says an app is skipped when its stack clones **and** its seed calls `deleteAllDomainRows`, "so `last-loop-lepin`, which clones but upserts, keeps being seeded". This branch makes both halves false and does not amend the ADR. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed TypeScript and JavaScript files | The only hits are `import * as`, `expect.any(Date)` and the word in prose | PASS |
| B04 | Workflow lint | `actionlint .github/workflows/preview.yml` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin, core | `scripts/pre-push-passed.sh 6991716fc03980bcd7ab30e31dd444f260a10d70` prints `tests-last-loop-lepin` | recorded pass | PASS |
| C02 | @borso-app/last-loop-lepin, e2e | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 6991716fc03980bcd7ab30e31dd444f260a10d70 --reporter=verbose`: 26 files, 342 tests, `test-seed.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/pragma, core | same record prints `tests-pragma`. e2e not run: no api/ or domain/ file changed | recorded pass | PASS |
| C04 | @borso/infra and @borso/shared-infra | same record prints `infra-cdk` and `infra-shared` | recorded pass | PASS |
| C05 | tooling | same record prints `tooling`. Also run here, `pnpm exec vitest run` on `branches-in-conflict.test.ts` and the three other tests that name a changed script or workflow: 4 files, 85 tests | 0 | PASS |
| C06 | Every app sharing the changed `globalSetup`, which `--changed` does not follow | `pnpm --filter @borso-app/<app> exec vitest run cdk/test` for archipel and pragma, with `--project core` added for banana-rush, borsouvertures, mois-des-darons, skull-king, talos and last-loop-lepin. All pass, in 2.3 to 3.5 s each | 0 | PASS |
| C07 | `*.utils.ts` siblings in last-loop-lepin, pragma and infra/cdk | each has its `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A branch that rewrote the same code is named, with the file | `it('names the branch of another session that rewrote the same code')` at scripts/branches-in-conflict.test.ts; `expect(printConflicts()).toBe('[same-files] origin/claude/sibling, not merged, conflicts with this branch in: apps/merge.ts')` | PASS |
| D02 | An unrelated branch, a document and a branch older than two days are left out | `it.each(…)('leaves out a branch that %s')` in the same file; `expect(printConflicts()).toBe('')` | PASS |
| D03 | A tip merged by squash is left out | `it('leaves out a branch GitHub merged by squash')` in the same file; `expect(printConflicts()).toBe('')` | PASS |
| D04 | The session's own branch is left out after an amend or a rebase | (none found). The fixture creates no remote ref for `mine`. See A02 | FAIL (blocking) |
| D05 | The push is never refused by this check | **structural:** `scripts/branches-in-conflict.sh >&2 \|\| true` at .husky/pre-push:101 | PASS |
| D06 | A cloned preview is not seeded by a deploy | **structural:** the `exit 0` under `grep -q 'cloneFromSchema'` at .github/workflows/preview.yml:368 comes before the only `curl` | PASS |
| D07 | A preview holds the test organiser and the given list | `it('passes a preview the client id and organisers it is given, beside the test organiser')` at apps/last-loop-lepin/cdk/test/stack.test.ts:436; `ORGANISER_BOOTSTRAP_EMAILS: 'organiser@last-loop-lepin.test,someone@example.fr'`. Fails on the old stack (run here) | PASS |
| D08 | A preview with no list holds the test organiser | `it('makes the test organiser the bootstrap organiser of a preview with no settings')` in the same file; `ORGANISER_BOOTSTRAP_EMAILS: 'organiser@last-loop-lepin.test'` | PASS |
| D09 | A new `registration-open` keeps no organiser or Wero handle of the run before | `it('starts registration-open again from the settings and the punches of the fixture')` at apps/last-loop-lepin/api/src/__test/test-seed.controller.test.ts:113; `toEqual({ ...fresh, shotgunOpensAt: expect.any(Date), updatedAt: null })`. Fails on the old seed (run here) | PASS |
| D10 | It leaves no loop punch claim | same test; `expect(await getDatabase().select().from(loopPunchClaimsTable)).toEqual([])` | PASS |
| D11 | A stack test builds no handler | `it('is written by no other test, because building it is most of the time of a synth')` at infra/cdk/test/unit/lambda-api.test.ts:151; `expect(written.filter((name) => name.endsWith('index.mjs'))).toEqual([])`. Fails on the old setup (run here) | PASS |
| D12 | A test that asks for the bundle gets it | `it('ships one ESM file and its map, and uploads nothing without a target')` in the same file; `expect(synthBundle().files).toEqual(['index.mjs', 'index.mjs.map'])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `applyRegistrationFixture` → `removeEditions` → `removeSetupEdition` (test-seed.service.ts:161) | Check-then-write: the edition is read, then deleted | Held at write time by one conditional delete, `.delete(editionsTable).where(matchEditionStillInSetup(slug)).returning(…)` at edition.repository.ts:200, inside the transaction that clears the roster, the passages and the punches. The route is mounted on non-production stages only | PASS |
| E02 | `seedEditionSettings` → `upsertEditionSettings` (edition-settings.repository.ts:92) | Check-then-write | None left. The seed no longer reads the settings it writes. One `onConflictDoUpdate` on `editionSlug` | PASS |
| E03 | `clearEditionRunners` (runner.service.ts) | Write path removed | Its callers now use `removeSetupEdition`, or `clearEditionRoster` in one test | PASS |
| E04 | Per-process state | Module-level variable | The diff adds none to an API file | PASS |

## Blocking findings

- A02 — after an amend, `branches-in-conflict.sh` names the session's own branch as another one that conflicts.
- D04 — no test covers the session's own remote ref.

## Non-blocking findings

- B02 — ADR-2026-08-09T1654 still says Last Loop's preview keeps being seeded by each deploy.

## Notes

- Question: a validator that seeds a race fixture on a cloned preview removes the production editions. A later deploy that changes the migrations runs the clone again, with `ON CONFLICT DO NOTHING`, so the removed rows could come back beside the fixture (inferred from `migration-runner/index.ts`, not run). The clone did this before this branch, and the inventory places "never both by turns" in the future. Is the comment "keeps its clone, and what a validator wrote in it" meant to cover that case?

## Verdict: FAIL
