# Technical validation — Every screen of an application checked by one command

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, by design)
- Branch: claude/check-every-screen-fits
- Base: 9842c12aba05f2a034efa210ca43cc6c01763360
- Run at: 2026-12-27T08:52:54Z
- Round: 1
- Reviewed: 9b68436ab83b75c812f562f5b860d40a9f4aca63
- Touched workspaces: root tooling (`scripts/screens`, `.github/workflows/ci.yml`), the walks of @borso-app/archipel, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma, @borso-app/talos

This is a round 1 on the revision made since [the last report](technical-validation-2026-12-27-0543.md), which was a round 2. It reads `9842c12ab..9b68436ab`. One merge of `main` sits in that range, so the files come from `git log --first-parent --no-merges`, plus the two files the merge itself reworded for this feature, `ci.yml` and the spec. What else the merge brought was not reviewed. The other rows stand in the earlier reports.

One finding of the last report is dismissed in a commit message, its B01. It has its row in A.

0 use cases routed to /visual-validation; out of scope for this report. The probes ran from the scratchpad and changed no tracked file.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 9 | "The loading texts come from the French locale of the application, each key named `loading`, and `aria-busy` counts too" | scripts/screens/screen-walk.core.ts:43, scripts/screens/walk-screens.ts:114 | `key.split('.').includes('loading')`, then `:text-is(…)` and `[aria-label=…]` for each text. The seven loading states of the last report's A02 come either from a key named `loading` or from the label of Talos's `Spinner`, `t('common.loading')`. | PASS |
| A02 | Behaviour 9 | "A read that fails with a 5xx is one" | scripts/screens/answer-server.ts:61, scripts/screens/walk-screens.ts:148 | `if (method === 'GET') refusedReads.set(…)`, then `.filter(([, status]) => status >= SERVER_FAILURE)`. A read inside a batch goes through the same `read('GET', …)`. | PASS |
| A03 | Behaviour 9 | "a screen … that shows a failure nobody asked for", and "`wrongScreens` names the failure screens of the application" | apps/pragma/test/screens/screen-walk.ts:451 | `'main [role=alert]:not(.text-ink, .text-ink-soft)', '[data-failure-notice] [role=alert]'`. Two failure screens of Pragma match neither. **Case 1, run:** `/sessions/:sessionId (details)` with `GET /api/sessions/:id` refused with 404 and an empty `GET /api/sessions`. The page shows "Cette session est introuvable." (checked with `shows`), and the walk finds nothing. `NotFoundNotice` passes `className="text-ink"`, which the selector leaves out. **Case 2, run:** `/members` with `GET /api/members` answering `{ members: [{ id: 'x' }] }`. The render throws, `AppErrorBoundary` shows "Quelque chose a cassé", and the walk finds nothing on 18 measures. The same happens on `/sessions`, `/setlists` and `/sessions/slots`. React hands a caught error to the boundary, so `pageerror` never fires, and the crash screen stands outside `main`. 254 of the 391 visits of Pragma have no `shows`, so nothing else would name it. | FAIL (blocking) |
| A04 | Behaviour 9 | The same claim in the other applications | apps/talos/test/screens/screen-walk.ts:644, apps/mois-des-darons/test/screens/screen-walk.ts:968 | Talos: `'[data-load-failed]'` and its not-found texts. Mois des Darons: `wrongScreens: [LOAD_FAILED]`, and every visit has a `shows` or is `isFailed` (0 of 365 without), so its crash screen is named by the missing element. Archipel, Borsouvertures and last-loop-lepin import their failure texts from the locale. Every 5xx read is named whatever the screen shows (A02). | PASS |
| A05 | Behaviour 9 | "a screen walked for its failure says `isFailed`" | scripts/screens/walk-screens.ts:230 | `if (!visit.isFailed) wrong.push(...(await listFailures(page, opened)))` | PASS |
| A06 | Behaviour 13 | "A page that draws no frame is still measured" | scripts/screens/walk-screens.ts:32-35 | `requestAnimationFrame(resolve); setTimeout(resolve, ${String(FRAME_LIMIT_MS)});` | PASS |
| A07 | Behaviour 13 | "one that stops answering is named and left after two minutes" | scripts/screens/walk-screens.ts:284-301 | `const hasAnswered = await isDoneWithin(walking, visitLimitMs);` is true as soon as `openVisit` ends, even when it ended because a click timed out on a frozen page. Then `if (hasAnswered && faults.size > 0) await shoot(…)` photographs the frozen page, and nothing catches its failure. **Failing case, run through the command:** a walk of two screens, `home` and `stuck`, where `stuck` has the step `text=Go` on `<button onclick="for(;;);">Go</button>`, with `--shots`. The run dies with `page.screenshot: Timeout 10000ms exceeded` at walk-screens.ts:169, exit 1, and prints no screen name, no defect and no summary. The defects of every other screen are lost too. CI always passes `--shots defects`. Without `--shots` the page is left, but named `finds no locator('text=Go').first()`, while the button is there. A click whose handler returns before the page freezes is named `stops answering`, as the spec says. | FAIL (blocking) |
| A08 | Behaviour 13 | "the longest walks are split over several runners" | .github/workflows/ci.yml:301 | `parts='{"pragma":3,"archipel":2,"borsouvertures":2,"mois-des-darons":2}'`. The `jq` line, run here, gives `pragma` 1/3 to 3/3, `archipel` 1/2 and 2/2, `talos` 1/1 | PASS |
| A09 | Behaviour 13 | "Each run ends inside the five minutes the operator set for CI" | .github/workflows/ci.yml:309 | GitHub returns no workflow run for this branch. Measured here on 4 cores with the shards of CI, build included: 25 s (banana-rush) to 141 s (talos). The install and the download of Chromium on a runner are not in those figures. | UNVERIFIABLE |
| A10 | Behaviour 14 | "every walk is clean" | apps/*/test/screens/screen-walk.ts | `pnpm screens <app> --shard <n>/<count> --shots <folder>` on the nine applications, 14 runs, each "no defect" and exit 0. None stalled. | PASS |
| A11 | Behaviour 17 | "A menu, a tooltip, a popover, a dialog and an opened drawer may cover the page" | scripts/screens/layout-scan.ts:34-35 | The sentence now lists what the scan forgives, which was the last report's A09 | PASS |
| A12 | Dismissal of the last report's B01, commit `611a02757` | "eight buttons of 44 px need 352 px and the screen has 320. The 44 px of …/score-keeper/spec/spec.md:30 are asked from 375 px up, where they measure 44.1 px" | docs/features/skull-king/score-keeper/spec/spec.md:30 | The line reads "Every page works at 375 px wide. Touch targets are at least 44 px." Measured again on `ranking, finished`, tab `Manches`, eight players at 375 px: each button is 44.1 px wide and 56 px high. 8 × 44 = 352. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | A file carrying `@FollowsBlueprint` claims to copy it | `scripts/blueprint.sh show test-screen-walk`, whose marker sits on `export const screenWalk` | `// @FollowsBlueprint test-screen-walk` then `const NOT_FOUND_TEXTS = [` at apps/talos/test/screens/screen-walk.ts:633. The new constant slipped between the marker and the walk it marks. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist: "a definition … still true", read on docs/standards/10-testing.md | read in the diff | "`wrongScreens` holds a selector for each failure the site can draw, its text imported from the French locale." Pragma, Banana Rush and Skull King select by role or class, and Pragma's misses two failures (A03). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B03 | Standards checklist, every other `reviewer` bullet | `scripts/screens/walk-screens.ts`, `answer-server.ts`, `check-screens.ts`, `screen-walk.core.ts` and `screen-walk.types.ts` read in full, the walks as diff hunks | no finding | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\|unknown)'` on `scripts/screens` and the walks | only words inside test titles, a screen text and a reason | PASS |
| B05 | Lint and types | `pnpm exec oxlint --type-aware scripts/screens apps/*/test/screens`, `pnpm run typecheck` | both exit 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 9842c12aba05f2a034efa210ca43cc6c01763360` printed nothing, so everything below was run here. `<base>` is that SHA.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose` | 0, 187 files, 3478 tests, among them `scripts/screens/screen-walk.core.test.ts` | PASS |
| C02 | root, browser measure | `pnpm exec vitest run --config vitest.screens.config.ts --reporter=verbose` | 0, 3 files, 70 tests | PASS |
| C03 | @borso-app/archipel | `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose` | 0, 334 files, 3512 tests | PASS |
| C04 | @borso-app/borsouvertures | same command | 0, 52 files, 651 tests | PASS |
| C05 | @borso-app/pragma | same command | 0, 690 files, 7483 tests | PASS |
| C06 | @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/talos | same command, then `pnpm screens` | The first prints "No test files found" and exits 0, because the only changed file is the walk, which no test imports. The command that runs the walk exits 0 on the three (A10). | PASS |
| C07 | @borso-app/archipel, e2e | `pnpm --filter <pkg> run test:e2e --changed <base> --reporter=verbose`, for the `api/` files `main` brought | 0, 17 files, 161 tests | PASS |
| C08 | the other applications, e2e | not run: no `api/` or `domain/` file changed by this feature | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: loading texts come from each key named `loading` | `reads each text whose key says loading, at any depth, once` at screen-walk.core.test.ts:43, `toEqual(['Chargement des ouvertures…', 'Je range…'])`; `takes the loading texts from the French locale of the application` at check-screens.browser.test.ts:68, `toContain('still loads')` | PASS |
| D02 | 9: a loading text, a loading label and `aria-busy` are each seen | `says that %s did not open` at walk-screens.browser.test.ts:107, `toEqual([…still loads])` at :108 | PASS |
| D03 | 9: a read that fails with a 5xx | `names a read refused with %i, unless the screen is walked for it` at walk-screens.browser.test.ts:114, `toEqual(faults)` at :118 | PASS |
| D04 | 9: a failure screen, also after the retries of the site | `names a failure the site shows once it has retried` at walk-screens.browser.test.ts:123, `toEqual(['did not open: shows #not-found'])`. It holds the mechanism. Which failures each walk names is A03. | PASS |
| D05 | 9: `isFailed` accepts the failure | walk-screens.browser.test.ts:120 and :133, `toEqual([])` | PASS |
| D06 | 9: a step that finds nothing | `says so when a screen never shows what it must, or a step finds nothing` at walk-screens.browser.test.ts:93, `finds no locator('#menu').first()` at :98 | PASS |
| D07 | 11: a pattern that matches no screen fails | `fails when the pattern matches no screen` at check-screens.browser.test.ts:52, `toEqual({ status: 1, … })` | PASS |
| D08 | 13: a page that draws no frame is measured | `measures a page that draws no frame` at walk-screens.browser.test.ts:144, `toHaveLength(12)` | PASS |
| D09 | 13: a page that stops answering is named and left | `names a page that stops answering, and ends` at walk-screens.browser.test.ts:151 only freezes the page from a timer, so the limit of the visit always ends it. No test freezes it under a step, the case that ends the whole run (A07). | FAIL (blocking) |
| D10 | 16: a banner no screen shows | `fails when no screen shows the banner of the walk` at check-screens.browser.test.ts:61, `toContain('the banner of the walk shows on no screen')` | PASS |
| D11 | 17: `data-scrolls-sideways` | `a time axis whose rows go on to the side` at layout-scan.browser.test.ts:174, in the list that expects no defect | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the revision write to a database or keep server state? | The first-parent file list holds no file under an `api/` and no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The new `refusedReads` map lives in one `startAnswerServer` call, one per visit. | PASS |

## Blocking findings

- A03 — Pragma's crash screen and its "introuvable" screens pass the walk, because `wrongScreens` matches neither
- A07, D09 — a page that freezes under a click kills the whole run when `--shots` is given, as in CI, with no report, and no test holds it

## Non-blocking findings

- B01 — Talos's blueprint marker now sits on `NOT_FOUND_TEXTS` and not on `screenWalk`
- B02 — the testing standard says `wrongScreens` holds every failure with its locale text, and three walks do otherwise

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A09: no CI run exists for the branch, so the five minutes cannot be read. The job's own `timeout-minutes` is still 10.
- Does the Pragma screen `/catalog/:songId (unknown song)` open what its name says? With its answers as written, the page shows the song Afterglow. `UNKNOWN_SONG_ANSWERS` (states.fixture.ts:165) still lists the song in `GET /api/songs`. The walk of that failure is older than this revision, and a correct fixture would also need `isFailed` once A03 is fixed.
- `listFailures` runs once, before the banner and offline conditions. Can a site draw a failure only when offline that the walk should name?

## Verdict: FAIL
