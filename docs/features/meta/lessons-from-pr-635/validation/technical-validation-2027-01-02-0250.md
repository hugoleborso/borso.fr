# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: 28794f486f94db59be27919f7eaed807c309988d
- Run at: 2027-01-02T03:00:00Z
- Round: 2
- Reviewed: 4442d2e02daf010cc4c07d133710b42cc629d948
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons, repository tooling (`scripts/`, `.claude/`)

This round reads `git diff 3f459d388176c8c506886c2ab8983b913e3fddcc..HEAD` alone. The other rows stand in `technical-validation-2027-01-02-0235.md`. No commit message dismisses a finding of round 1. 0 use cases routed to `/visual-validation`.

`scripts/pre-push-passed.sh 3f459d388176c8c506886c2ab8983b913e3fddcc` printed nothing, so every run below was made here. Each probe was undone, and `git status --short` was empty before this report.

## A. Correctness vs spec

Only what the fixes add beyond the findings of round 1.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | *Causal tree*, last paragraph | Root 3 is fixed for the visual review too | .claude/workflows/feature-pipeline.js:511; .claude/agents/visual-validator.md:109 | `const changedSince = { technical: start.isCodeUnreviewed, visual: start.isScreenUnreviewed };` and ``- Reviewed: <`git rev-parse HEAD` when you start>`` | PASS |
| A02 | Row 03, dantotsu *What it lets through* | What the keyboard covers is counted in pixels | scripts/browser/iphone-run.ts:160 | `if (hidden > 0)`. The run prints `the keyboard covers the last 81 px, which this measure does not judge: look there` | PASS |
| A03 | Row 09 | The kaizen hook still reads each changed log after its rewrite | scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts:7 | `const PORCELAIN_PATH = /(?<=^.{3}).+$/gmu;` takes what follows the three status characters, as the slice did | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, B01 | `3051f3075` apps/last-loop-lepin/site/src/lib/queries/punches.ts:121. The answer is written in the cache after `cancelQueries`, then the key is invalidated. The button is disabled while a correction is pending, so no second press leaves early | PASS |
| R02 | A04 | `3051f3075` apps/mois-des-darons/site/src/components/organisms/TaskLimitPanel.tsx:18 fixes the two quick taps round 1 named. Two other paths still refuse one admin as if somebody else had changed the limit. Both were run as component tests against a server that compares `seen` as the real one does. **Late read:** the admin comes back to the window, which reads the tasks again. They tap « Chaque semaine » (200) before that read answers. The read then answers `once`, its value of before the write, and overwrites the cache. They tap « Chaque jour ». Sent: `{"limit":"daily","seen":{"limit":"once"}}` → 409. Stored: `weekly`. Screen: « Chaque jour » arrive trop tard, la limite vient de changer. **Failed first pick:** two quick taps, the first answers 503. The second still sends `seen: weekly`, which was never stored → 409, same sentence, `once` stored. Cause of the late read: `useSettleTask` at tasks.queries.ts:46 writes the answer without `cancelQueries`, which `useDeleteTask` and the Last Loop fix both call first. Cause of the other: `seenLimit` is fixed at the tap, from a pick not stored yet. Before this branch the write had no condition, so `daily` was stored in both | FAIL (blocking) |
| R03 | A05, B02, E03 | `bd5f804f9` apps/mois-des-darons/api/src/tasks/task-tool.service.ts:53. The tool takes `seen` from its input and no longer reads it. `list_tasks` gives `limit`, and the schema refuses a call without `seen`. The invariant is now true | PASS |
| R04 | A07 | `4f0c1ea6c` scripts/browser/iphone-run.ts:4 imports `scroll-scan-script.ts`, which imports nothing. Run here on a copy of `scripts/` with no `node_modules`: it loads and stops at `ECONNREFUSED 127.0.0.1:4723`, where Appium would answer. Run 53237029708 measured five pictures on the macOS machine | PASS |
| R05 | A08 | `4442d2e02` docs/dantotsus/the-home-page-called-cut-that-only-scrolled.md:80. The log of run 53237029708, at `bd5f804f9`, was downloaded. It holds the quoted lines, the five other parts and the failed `open`. The level is now 4 | PASS |
| R06 | D03 | `corrects its own correction, even when the read that follows the first one fails` at CorrectionPanel.test.tsx:110, `{ seen: { finishedAt: corrected } }`. `sends two quick picks of one admin in turn, the second made over the first` at TasksPage.test.tsx:318, `expect(sent[1]).toEqual({ limit: 'daily', seen: { limit: 'weekly' } })`. The two cases of R02 have no test, and are counted there | PASS |
| R07 | D04 | `corrects the limit of a task, and discards one at the second refusal` at mcp.controller.test.ts:220; `toEqual(refusal('task-limit-changed'))` | PASS |
| R08 | D08 | Shown by the real run of R04 and R05, since the measure needs a simulator. No automated test loads the script, see Notes | PASS |
| R09 | E04 (non-blocking) | `3051f3075`. The Mois des darons test holds: with the rule replaced by a read, a comparison and a plain write, it failed 3 times in 4. The Last Loop test does not, see E02 | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | each changed source file read in full | One finding, the missing cancel in `useSettleTask`, counted in R02. Introduced: pre-existing, and harmful since this branch sends the cached limit as `seen`; Fix size: one file | PASS |
| B02 | Type assertions are `as const` or `as unknown`, no `any` | the diff read | none added | PASS |
| B03 | Lint and types | `pnpm run lint`, `pnpm run typecheck:tooling`, `typecheck` of both applications | all exit 0 | PASS |

## C. Tests pass

`<sha>` is 3f459d388176c8c506886c2ab8983b913e3fddcc.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `run test:core --changed <sha> --coverage --reporter=verbose`: 8 files, 212 tests, `CorrectionPanel.test.tsx` and `punch-correction.core.test.ts` among them | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `run test:e2e --changed <sha> --reporter=verbose`: 1 file, 12 tests, `punch.controller.test.ts` | 0 | PASS |
| C03 | @borso-app/mois-des-darons | `test:core`, same flags: 12 files, 184 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/mois-des-darons | `test:e2e`, same flags: 25 files, 225 tests, `votes.controller.test.ts` and `mcp.controller.test.ts` among them | 0 | PASS |
| C05 | tooling | `pnpm exec vitest run --changed <sha> --reporter=verbose`: 3 files, 79 tests, `feature-pipeline-workflow.test.ts` and `screen-fits.core.test.ts` among them | 0 | PASS |
| C06 | tooling, browser | `pnpm exec vitest run --config vitest.screens.config.ts scripts/screens/check-screens.browser.test.ts`: 5 tests | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A screen fixed by hand after the last visual report is looked at again | `looks again at a screen fixed by hand after the last visual report` at feature-pipeline-workflow.test.ts:599; `expect(run.labels).toContain('visual-validation-03')` | PASS |
| D02 | The kaizen hook asks git about the log that changed, and no other path | kaizen-sweep-is-seeded.core.test.ts:102; `` `git diff --quiet FETCH_HEAD -- ${log}` `` | PASS |
| D03 | The assistant's tool refuses a call that says nothing seen | tasks.schema.test.ts:126; `expect(taskLimitToolInputSchema.safeParse({ task, limit: 'daily' }).success).toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `changeTaskLimitForTool` → `didUpdateTaskLimit` (apps/mois-des-darons/api/src/tasks/tasks.repository.ts:38) | Check-then-write | `inArray(taskTable.limit, [seenLimit, limit])` in the one conditional `UPDATE`, with the author's own `seen`. Concurrent test at votes.controller.test.ts:414 | PASS |
| E02 | `correctPunch` → `didCorrectPunch` (apps/last-loop-lepin/api/src/punch/punch.repository.ts:131) | Concurrent proof | The code is right. Its test, `lets one of two corrections sent at the same instant through` at punch.controller.test.ts:151, does not make the two requests overlap. With the rule replaced by a read, a comparison and a plain write, it stayed green 10 times in 10, and the log of 6 of those runs shows the second read 4 to 5 ms after the first write. With `await openConnectionsForConcurrentRequests()` before the `Promise.all`, as `punch.service.test.ts` does, the same broken code failed 5 times in 6 | FAIL (non-blocking) |
| E03 | Module state in changed API files | Per-process state | The diff adds no module-level `let`, `Map` or `Set` under `apps/*/api` | PASS |

## Blocking findings

- R02 — Mois des darons still refuses an admin's own second pick as somebody else's, after a read that answers late or a first pick that fails.

## Non-blocking findings

- R09, E02 — the concurrent test of Last Loop passes on code that loses a change, because its two requests never overlap.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- No automated test loads `iphone-run.ts` without packages. Should one, since the next package imported through it would only show on the macOS machine?
- `isScreenUnreviewed` reads a `Reviewed:` line that visual reports written before this branch do not hold. What should the start agent answer for a feature resumed on such a report?
- The pictures of the simulator's proof show Safari's address sheet over the page, left by the failed `open`. The measures concern the page beneath, so the proof rests on the log and not on the pictures.

## Verdict: FAIL
