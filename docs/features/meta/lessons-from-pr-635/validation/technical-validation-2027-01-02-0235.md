# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: 28794f486f94db59be27919f7eaed807c309988d
- Run at: 2027-01-02T02:45:00Z
- Round: 1
- Reviewed: 3f459d388176c8c506886c2ab8983b913e3fddcc
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/archipel, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, @borso/shared, repository tooling (`scripts/`, `lint-rules/`, `.claude/`)

Category A checks the `fixed:`, `dantotsu:`, `refactor:` and `knowledge:` decisions this branch makes. Rows fixed in #635 (02, 15, 19), the `no-op` rows and the merged rows (04, 21) are left out. 0 use cases routed to `/visual-validation`: the inventory names none. The look of the two new refusal sentences at 375 px is that validator's.

`scripts/pre-push-passed.sh <base>` printed nothing, so every run below was made here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | Of two people who correct one finish time, the later is refused | apps/last-loop-lepin/api/src/punch/punch.repository.ts:141, punch.service.ts:200 | `inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])`, then `if (!isCorrected) throw new ChangeConflictError(['finishedAt'])` | PASS |
| A02 | Row 01, dantotsu *Countermeasure* | On the site, only a time its author never saw is refused | apps/last-loop-lepin/site/src/lib/queries/punches.ts:120 | `onSuccess` ignores the answer and only invalidates, so the row keeps the old `finishedAt` until a read succeeds, and the next correction sends it as `seen`. Failing case, run as a component test: one organiser saves 06:41 (200), the read that follows answers 503, the same organiser saves 06:40. The request carries `seen: 04:42Z` while the store holds their own 06:41. Result: 409 and « bruno, 06:40: too late, time already corrected », with nobody else involved. A second press before the read returns, or a read served from before the commit, gives the same. Before this branch the second correction was saved | FAIL (blocking) |
| A03 | Row 01 | Of two admins who pick a limit for one task, the later is refused by the route | apps/mois-des-darons/api/src/tasks/tasks.repository.ts:46 | `.where(and(eq(taskTable.id, taskId), inArray(taskTable.limit, [seenLimit, limit])))` | PASS |
| A04 | Row 01 | On the site, only a limit its author never saw is refused | apps/mois-des-darons/site/src/components/organisms/TaskLimitPanel.tsx:18 | `useChangeTaskLimit(taskId, limit)` takes `seen` from the cached task, and the choice stays active while a write is pending. Failing case, run as a component test with answers delayed 150 ms: one admin taps « Chaque semaine » then « Chaque jour ». Requests: `weekly, seen once` → 200, `daily, seen once` → 409. Stored: `weekly`. Screen: « Chaque jour » arrive trop tard, la limite vient de changer. Before this branch the write had no condition, so `daily` was stored. These are radio inputs, so arrow keys send the same burst | FAIL (blocking) |
| A05 | Row 01; standard 04 *A change never wins in silence*; the new line of `domain/INVARIANTS.md` | No path overwrites a limit its author never saw | apps/mois-des-darons/api/src/tasks/task-tool.service.ts:60 | `const change = { limit, seen: { limit: task.limit } }`, where `task` was read in the same call. The tool fills `seen` with what is stored, so the check cannot refuse. Failing case, run on Postgres: admin 1 lists the task at `once`, admin 2 sets `weekly`, admin 1 calls `set_task_limit` with `daily` → `isError: false`, `daily` stored, `weekly` lost and nobody told. The dantotsu's *What it lets through* does not name this path | FAIL (blocking) |
| A06 | Row 01, dantotsu *Eradication* | The rule names each `put` and `patch` that asks for nothing seen | lint-rules/edit-names-what-was-seen.js:52, .oxlintrc.json:547 | `if (sourceText === undefined \|\| isSeenAskedBy(schema, sourceText)) continue;`. `pnpm run lint` exits 0. 21 disable lines exist, the number the dantotsu gives | PASS |
| A07 | Row 03, dantotsu `the-home-page-called-cut-that-only-scrolled` | Each simulator picture comes with its measure | scripts/browser/iphone-run.ts:4 | `import { SCROLL_SCAN } from '../hooks/checks/screen-fits.core.ts'` reaches `shell-command.core.ts`, which imports the package `unbash`. `.github/workflows/iphone.yml` installs no `node_modules`. Failing case: run [53235819690](https://github.com/hugoleborso/borso.fr/actions/runs/53235819690), on this branch at `6109408c5` (`scripts/` is unchanged since), failed at *Drive Safari* with `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'unbash' imported from …/scripts/hooks/shell-command.core.ts`. No picture and no measure. Merged, `scripts/iphone.sh` fails for every caller, since it runs `main`'s copy by default | FAIL (blocking) |
| A08 | Row 03, same dantotsu | The eradication is level 1 and its proof is recorded | docs/dantotsus/the-home-page-called-cut-that-only-scrolled.md:77 | `**Proof it can fail:** PROOF_PENDING`. Line 45 rests its demonstration on « the two last pictures of the run under *Proof* », and no such run exists, since the only one crashed (A07) | FAIL (blocking) |
| A09 | Row 05 | A new run asks git whether code changed since the reviewed commit | .claude/workflows/feature-pipeline.js:219 | `isReviewed: !start.isCodeUnreviewed`, fed by `git diff --quiet <that SHA> HEAD -- . ':!docs'` | PASS |
| A10 | Row 06 | A fix round that changes documents alone calls for no review | .claude/workflows/feature-pipeline.js, `fix` | `work.isReviewed = work.isReviewed && round.isCodeUnchanged === true;` | PASS |
| A11 | Row 07 | The brief compares the two folders with `diff -rq` | .claude/workflows/feature-pipeline.js, `review` | ``Copy each file that `diff -rq docs/kaizen <the validator's worktree>/docs/kaizen` names`` | PASS |
| A12 | Row 08 | The shared paragraph takes what to commit as its argument | .claude/workflows/feature-pipeline.js, `inWorktree` | `inWorktree('Commit nothing: write the report and return its path.')` | PASS |
| A13 | Row 09 | The merge lets the hooks' own files through | scripts/hooks/checks/merge-strands-no-work.core.ts:36 | `...WRITTEN_BY_HOOKS.map((folder) => `:(exclude)${folder}`)`. Run in a real repository: both hook files changed → empty output, `a.ts` changed too → ` M a.ts` | PASS |
| A14 | Row 09 | A kaizen starts only once its branch holds the log | scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts:17 | `git diff --quiet FETCH_HEAD -- <log>`. Run in a real repository: exit 1 while the seed branch lacks the line, exit 0 once the file is copied there | PASS |
| A15 | Row 10 | `--shots` with `--only` shoots every screen | scripts/screens/walk-screens.ts:209 | `if (defects.length > 0 \|\| isEveryScreenShot === true)` | PASS |
| A16 | Row 11 | The walk serves its own copy | scripts/screens/check-screens.ts:58, :79 | `cpSync(join('apps', app, 'dist'), site, { recursive: true })`, `folder: site` | PASS |
| A17 | Row 12 | The knowledge entry prints on `lng=en` | docs/knowledge/agent-browser-cli-quirks.md:6 | `- '[?&]lng=(en\|fr)\b'` | PASS |
| A18 | Row 16 | The finish time field shows what was stored after a refusal | apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx:165 | `key={punch.finishedAt}`, with `onError` reading the list again | PASS |
| A19 | Row 26 | The seeding test no longer reads the real date | apps/mois-des-darons/api/src/__test/test-seed.controller.test.ts:143 | `await tester.moveClock(DECEMBER);` | PASS |
| A20 | *Shared test helper* | Four applications share the file draft #633 holds, byte for byte | packages/shared/account-handling/software-authenticator.test-utils.ts | Blob `f59b13eb592d427f5a03dce41edcde32b93cdcff` here and at #633's head. The commit is 25 insertions and 570 deletions, 545 net where the inventory says 546 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | 06: « a pessimistic mutation writes what the response holds, then invalidates the affected key, because the read that follows can fail » | read in full | `onSuccess: (_result, variables) => {` at apps/last-loop-lepin/site/src/lib/queries/punches.ts:120; Introduced: pre-existing, and harmful since this branch sends the cached time as `seen`; Fix size: one file. It is the cause of A02 | FAIL (blocking) |
| B02 | 01: « a rule in an `INVARIANTS.md` [is] still true » | read in full | `Of two limits two admins pick over the same one, the later is refused` at apps/mois-des-darons/domain/INVARIANTS.md:35, false through `set_task_limit` (A05); Introduced: this branch; Fix size: one file, with A05 | FAIL (blocking) |
| B03 | 12: « the reason on a disable comment is a claim about that line which a reader can check » | the 21 disable lines read; the less obvious ones checked in their service | `STATUS_BEFORE` is compared in edition.service.ts:241, `refusePhaseMove` in games.service.ts:244, the host in lobby.service.ts:154, the author of a board in `didSaveOwnDraft` | PASS |
| B04 | 04: the rule is held by one conditional write | read in full | punch.repository.ts:131 and tasks.repository.ts:38 | PASS |
| B05 | 03: derived types; 01: verbs and names; 09: key paths | read in full | `CorrectPunchInput` and `TaskLimitChange` come from `z.infer`; `did…` returns a boolean; `admin.corrections.changed-meanwhile` names its screen | PASS |
| B06 | Type assertions are `as const` or `as unknown`, no `any` | diff searched for both | only `] as const)` at punch.controller.test.ts:130 | PASS |
| B07 | Lint, types, copy length | `pnpm run lint`, `typecheck:tooling`, `typecheck` of the seven workspaces, `check-copy-length.ts` | all exit 0 | PASS |

## C. Tests pass

`<base>` is 28794f486f94db59be27919f7eaed807c309988d.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `run test:core --changed <base> --coverage --reporter=verbose`: 30 files, 514 tests, `CorrectionPanel.test.tsx` and `admin-errors.core.test.ts` among them | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `run test:e2e --changed <base> --reporter=verbose`: 37 files, 465 tests, `punch.controller.test.ts` among them | 0 | PASS |
| C03 | @borso-app/mois-des-darons | `test:core`, same flags: 47 files, 455 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/mois-des-darons | `test:e2e`, same flags: 28 files, 236 tests | 0 | PASS |
| C05 | @borso-app/pragma | `test:core`: 5 files, 26 tests. `test:e2e`: 68 files, 1162 tests | 0 | PASS |
| C06 | @borso-app/archipel | `test:e2e`: 11 files, 150 tests. `test:core` selects no file: the diff holds lint comments and a test helper | 0 | PASS |
| C07 | @borso-app/skull-king | `test:e2e`: 3 files, 114 tests. `test:core` selects no file, same reason | 0 | PASS |
| C08 | @borso-app/talos | `test:e2e`: 29 files, 286 tests. `test:core` selects no file, same reason | 0 | PASS |
| C09 | tooling | `pnpm exec vitest run --changed <base> --reporter=verbose`: 4 files, 86 tests (the lint rule, the pipeline, both hooks) | 0 | PASS |
| C10 | tooling, browser | `pnpm exec vitest run --config vitest.screens.config.ts scripts/screens/check-screens.browser.test.ts`: 5 tests | 0 | PASS |
| C11 | the seven workspaces | each `*.utils.ts` has its `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: two corrections over one time, both orders | `refuses the later of two corrections made over the same time, in both orders, and keeps the first` at punch.controller.test.ts:123; `expect(refused.status).toBe(409)` | PASS |
| D02 | Row 01: two limits over one | `refuses the later of two limits picked over the same one, and keeps the first` at votes.controller.test.ts:401; `expect(await readRefusal(refused)).toBe('task-limit-changed')` | PASS |
| D03 | Row 01: one person who changes the same value twice in a row keeps the second, on both sites | (none found) The API tests pass the fresh value by hand, so A02 and A04 go unseen | FAIL (blocking) |
| D04 | Row 01: the assistant's tool refuses a limit changed meanwhile | (none found) `mcp.controller.test.ts:220` calls `set_task_limit` with one author | FAIL (blocking) |
| D05 | Row 01: the author is told what was refused, Last Loop | `shows the time another organiser saved when a correction made over the old one is refused` at CorrectionPanel.test.tsx:110; `parameters: expect.objectContaining({ name: 'bruno', detail: '06:41' })` | PASS |
| D06 | Row 01: the same, Mois des darons | `names the limit refused and shows the one another admin picked` at TasksPage.test.tsx:318; `'« Chaque semaine » arrive trop tard, la limite vient de changer.'` | PASS |
| D07 | Row 01: the lint rule | lint-rules/edit-names-what-was-seen.test.js; `errors: [{ messageId: 'editWithoutSeen', … }]` | PASS |
| D08 | Row 03: each simulator picture has its measure | (none found) No test loads `iphone-run.ts`, and its one real run crashed (A07) | FAIL (blocking) |
| D09 | Row 05 | `reviews a fix made by hand after the last report, on a new run that nobody prepared` at feature-pipeline-workflow.test.ts:574; `expect(run.labels).toContain('technical-validation-03')` | PASS |
| D10 | Row 06 | `sends no reviewer after a fix round that changed documents alone` at :599; `expect(run.labels).not.toContain('technical-validation-02')` | PASS |
| D11 | Rows 07 and 08 | `asks an agent for nothing its worktree refuses, and never to commit and not to` at :609; `expect(prompt).not.toContain('git status --porcelain -- docs/kaizen')` | PASS |
| D12 | Row 09: the merge | merge-strands-no-work.core.test.ts:34 answers only the command that carries both exclusions | PASS |
| D13 | Row 09: the kaizen | `refuses a sweep whose branch lacks lines the hooks logged since the last commit` at kaizen-sweep-is-seeded.core.test.ts:76; `kind: 'refuse'`, then `'pass'` once the branch holds them | PASS |
| D14 | Row 10 | `shoots every screen it was asked for by name, defect or not, and none of a whole clean walk` at check-screens.browser.test.ts:53; `toContain('home-usual-plain-667x375.png')` | PASS |
| D15 | Row 11 | **structural:** the server reads the copy, `folder: site` at check-screens.ts:79 | PASS |
| D16 | Row 12 | **structural:** the trigger is the data at agent-browser-cli-quirks.md:6 | PASS |
| D17 | Row 16 | CorrectionPanel.test.tsx:110; `expect(readTime()).toBe(formatHourMinute(new Date(corrected)))` | PASS |
| D18 | Row 26 | `seeds around the clock of the browser when no instant is given` at test-seed.controller.test.ts:141; `expect((await askSeed(tester, {})).successes).toBe(0)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `correctPunch` → `didCorrectPunch` (apps/last-loop-lepin/api/src/punch/punch.repository.ts:131) | Check-then-write | One conditional `UPDATE … WHERE … RETURNING` decides. Probed with three corrections at once, ten times: one 200 and two 409 each time | PASS |
| E02 | `changeTaskLimit` → `didUpdateTaskLimit` (apps/mois-des-darons/api/src/tasks/tasks.repository.ts:38) | Check-then-write | Same shape. Probed with two admins at once, ten times: one 200 and one 409 each time | PASS |
| E03 | `changeTaskLimitForTool` (task-tool.service.ts:60) | Check-then-write | `seen` is read by the server and not by the author. It holds only the instant between that read and the write. Failing case in A05 | FAIL (blocking) |
| E04 | Both conditional writes | Concurrent proof | No test fires two corrections or two limits at once. D01 and D02 send them one after the other, so a service that reads, compares, then writes would pass them too | FAIL (non-blocking) |
| E05 | `voidPunch` (punch.service.ts:206), in a changed file | Check-then-write | The void and the release of the claim share one transaction, and this diff does not change them. See Notes | PASS |
| E06 | Module state in changed API files | Per-process state | The diff adds no module-level `let`, `Map` or `Set` under `apps/*/api` | PASS |

## Blocking findings

- A02, B01 — Last Loop refuses an organiser's second correction as somebody else's when the list was not read again in between.
- A04 — Mois des darons refuses an admin's second tap as somebody else's, and keeps the first.
- A05, B02, E03 — `set_task_limit` fills `seen` with the stored value, so an assistant still erases another admin's limit in silence, against the new invariant.
- A07 — `scripts/iphone.sh` crashes before its first step, on a package the macOS machine does not install.
- A08 — the dantotsu on the home page ships `PROOF_PENDING` and cites pictures that do not exist.
- D03 — no test has one person change the same value twice in a row.
- D04 — no test has the assistant's tool meet a limit changed meanwhile.
- D08 — nothing tests that the simulator script loads or measures.

## Non-blocking findings

- E04 — no test sends two competing changes at once.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Voiding a punch names nothing its author saw. Should a void be refused over a finish time corrected meanwhile? Standard 04 excepts a deletion in Pragma alone, and the dantotsu's *What it lets through* does not name `delete`.
- Appium's `execute/async` is new in `iphone-run.ts`, and the script sets no async timeout. Does Safari wait for the measure? The crash of A07 came before that call, so nothing has shown it yet.
- `isCodeUnreviewed` also turns true when `main` was merged in since the last report. Is a review of that merge wanted?
- `useSettleTask` of Mois des darons writes the answer and does not invalidate, where the bullet of standard 06 asks for both. It predates this branch, and no failing case was found.
- The dantotsu's count of 3 corrected finish times in production was not checked.

## Verdict: FAIL
