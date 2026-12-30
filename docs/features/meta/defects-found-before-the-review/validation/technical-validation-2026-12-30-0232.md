# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Run at: 2026-12-30T02:42:28Z
- Round: 1
- Reviewed: 7bb7064ba1f9c4b5650094053410246ef06e8dc7
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/borsouvertures, @borso-app/skull-king, @borso-app/banana-rush, @borso-app/borso-fr, @borso/shared, @borso/infra, root tooling (`scripts/`, `lint-rules/`, `.husky/`, `.oxlintrc.json`)

This is a round 1 on the revision made since `technical-validation-2026-12-29-2215.md`, a round 2 that passed with no finding. It reads `6461a2cfb..7bb7064ba`, 23 commits. No commit message dismisses a finding, and that report had none to dismiss. Behaviours 1 to 4 and 7 stand in the earlier reports, because the range changes none of the code that holds them, apart from two message texts of `scripts/gates/app-registration.gate.ts`.

Pragma, Archipel, Talos and Mois des darons belong to two other validators, so behaviours 10 and 12 have no row here. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8, row 15 | "What each screen and each API answers is unchanged, rows 16 and 17 aside" | apps/last-loop-lepin/site/src/components/organisms/send-refusal.core.ts:12, PunchPanel.tsx `sendMark` | Two organisers mark the same runner at the same station on the same loop. The API answers the second `409 {"error":"already-passed"}` (apps/last-loop-lepin/api/src/passage/passage.controller.ts:54). At the base, `selectPunchError` turned every 409 into `admin.punch.already-punched`, « Already punched this loop. ». Now `selectCauseKey(error) ?? selectRegistrationErrorKey(error)` finds no `already-passed` in `KEY_BY_REFUSAL_CODE` (admin-errors.core.ts:108) and answers `registration.error.generic`, « Something went wrong. Try again. ». Trying again can never succeed. Run: `selectSendReason(new ApiError(409, { error: 'already-passed' }))` received `registration.error.generic`. Introduced by `134a012c1` | FAIL (blocking) |
| A02 | Behaviour 9, second sentence | "In every application […] A first reading that fails still shows its error and a way to try again" | apps/last-loop-lepin/site/src/routes/account-page.core.ts:18, AccountPage.tsx:66 | `GET /api/auth/me` answers 500 on the first load of `AccountPage`. The page renders an empty body with no button: `return { layout: 'unread', … }`, then `unread: null`. Rendered here with that answer, `AdminPage` is empty too. `ShotgunPage` shows its title alone when `/api/auth/me`, `/api/editions/current` or `/api/me/registration` fails. Row 17 corrected this same defect in Talos. The blank account page predates the branch. The word "still" can also be read as "where it already did", in which case the sentence of the spec has to say so | FAIL (blocking) |
| A03 | Behaviour 9, first sentence, row 16, Last Loop Lepin | "a refresh that fails leaves on screen the page already read" | apps/last-loop-lepin/site/src/routes/account-page.core.ts:18-24, archived-race-read.core.ts:26 | `const hasReadProfile = hasRead(reads.profile);` and `if (reads.some(({ isLoadingError }) => isLoadingError)) return 'failed';` | PASS |
| A04 | Behaviour 9, row 16, Banana Rush | same | apps/banana-rush/site/src/lib/game-recap.core.ts, apps/banana-rush/site/src/routes/GamePage.tsx:127 | `if (hasRead(query)) return 'read';` in `selectReadingState`, and `if (game === undefined) {` guards the error screen, which offers `gameQuery.refetch()` | PASS |
| A05 | Behaviour 9, Skull King and Borsouvertures | same | apps/skull-king/site/src/routes/RootPage.tsx:51, apps/borsouvertures/site/src/components/organisms/TopBar.tsx:21 | `if (game === undefined) {` comes before any error, and `isSessionExpiryShown(screen, syncStatus, session.data)` reads the data alone | PASS |
| A06 | Behaviour 11, row 17 | The openings search keeps its button when the text typed holds no letter | apps/borsouvertures/site/src/ratings/opening-progress.core.ts:65-73 | `const wanted = foldForSearch(search.trim()); const isIdle = wanted === '';` then `canShowMore: isIdle && rows.length > countWhenIdle` | PASS |
| A07 | Behaviour 8, row 15 | Two facts combined, or two amounts ordered, are refused outside a pure file | lint-rules/decisions.js `decidesOnFacts`, .oxlintrc.json:510 | `return countFacts(node) > 1 \|\| ordersTwoAmounts(node);`. Planted in a component of Last Loop: `const one = a.n >= a.m`, `const two = isA && isB` and a returned `a.n < a.m` are each refused. The rule is `"error"` with no option, and no line disables it | PASS |
| A08 | Behaviour 8 | "refused whatever name holds it" | lint-rules/decisions.js:212 `isFact` | `const three = a.late && a.done`, two boolean fields without a claim prefix, and `[isA, isB].every(Boolean)` pass the rule (planted in a component, `oxlint` prints no purity finding for either). Standard 02 defines a fact as "a value named as a claim", so the rule follows the standard and the sentence of the spec is wider. The table of ways of `a-name-moved-no-decision` lists neither | FAIL (non-blocking) |
| A09 | Behaviour 6, row 08 | An identical file in two applications is refused at the commit and in CI | scripts/quality/check-repeated-modules.ts:10-19, .github/workflows/ci.yml:131-136, .husky/pre-commit:262 | `listRepeatedModules(tracked, …)` now reads every file. `if (repeated.length > 0) process.exitCode = 1;`. Run on the tree: `no file repeats another application's`, exit 0 | PASS |
| A10 | Behaviour 6, accepted cases | A configuration at the root, a stylesheet and a table importing from its application pass | scripts/quality/repeated-module.core.ts | `.filter(({ path }) => FILE_IN_A_FOLDER_OF_AN_APP.test(path))`, the content test unchanged since the last report | PASS |
| A11 | Behaviour 5 | A `passes` row leaves the entry open | scripts/quality/dantotsu-ways.core.ts | `if (readWays(document).some(({ result }) => result !== REFUSED)) return OPEN_LEVEL;`. It comes first, so it also opens an entry of the new kind `removed` | PASS |
| A12 | Behaviour 5 | "A `refused` row names a mechanism that exists" | scripts/quality/dantotsu-ways.core.ts:117 | A row `taps twice`, `scripts/a.test.ts`, refused, is accepted when that file holds only `it.skip('taps twice', run)` or the comment `// taps twice` (both run here, no problem returned). `removeQuoting(text).includes(removeQuoting(way))` reads the whole text. The base refused both, with 9 test cases that `2a10045ec` deletes, and neither its message nor the table of `the-case-stopped-showing-and-its-cause-stayed` names the property dropped | FAIL (non-blocking) |
| A13 | Row 07 | The slow test is corrected, and Stryker runs as shipped | package.json, docs/dantotsus/three-million-pixels-per-mutant.md | `patchedDependencies` and `patches/` are gone, and `grep patched pnpm-lock.yaml` finds nothing. The entry says the patch was dropped and why | PASS |
| A14 | Row 08 | One copy of the shared code, called with the values of the application | packages/shared/persistence/database/database-reader.client.ts, apps/*/api/src/database/client.ts | `export const { getDatabase } = buildDatabaseReader(schema);` in the four applications. `hashTokenHex` and the deleted `hashPlayerToken` have the same body | PASS |
| A15 | Row 14 | An application with no row of its own misses its target when an alert is open | scripts/quality/quality-dashboard.core.ts `findTarget`, docs/quality/targets.md | `own.find((target) => target.app === indicator.app) ?? own.find((target) => target.app === EVERY_APP)` and `\| sentry-issues-open \| every app \| 0 \|` | PASS |
| A16 | Row 14 | Borsouvertures tries again when the browser aborts a save | apps/borsouvertures/site/src/lib/event-store.adapter.ts `runStoreOperation` | `if (!isAbortWithoutReason(error)) throw error; return await runOnFreshConnection(...operation);` | PASS |
| A17 | Row 18 | "the check follows the shared modules an application imports" | scripts/architecture/architecture-model.ts `readSharedExternals` | `dependsOnExternal: [...new Set([...matchAll(DEPENDS_ON_EXTERNAL_TAG, text), ...sharedExternals])]`. With `aws-ses` renamed in the manifest of Last Loop, `--check-externals` names `account-email.setup.ts`, which reaches it through a shared module, and exits 1. Clean tree: exit 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 06: "a pessimistic mutation writes what the response holds, then invalidates the affected key, because the read that follows can fail" | `useVoidPunch`, marked `// @FollowsBlueprint query-pessimistic-mutation` | `onSuccess: async (_answer, variables) => { … setQueryData … }` at apps/last-loop-lepin/site/src/lib/queries/punches.ts:116 filters the cached list and never invalidates `runnerKey`; Introduced: this branch, which made the mutation pessimistic; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | The diff of each changed source file read in full, and the whole file where a row cites it. Untouched parts of the other files were not read again | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` of these workspaces changed. The one disable comment added says "The runners are the one list of this screen.", which a reader can check | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep "\bas "` over the 442 changed code files outside the four other applications | No `any` type and no other assertion. The hits are prose | PASS |
| B04 | Lint, types and shared package admission | `oxlint` on the five applications, `packages`, `infra`, `scripts`, `lint-rules`; `typecheck` of each workspace; `check-shared-package-admission.ts`; `check-dantotsu-front-matter.ts` | exit 0 each | PASS |
| B05 | No reference left to removed tooling | `grep` for `wiring-survivors`, `changed-wires`, `wiring-plan`, `stryker-hit-counter` | Two lines of the friction log, which is a history | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7` printed no gate, so everything ran here. The lockfile moves dependencies of the five applications to `@borso/shared`, so their core suites ran without `--changed`. `<base>` is `6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --coverage --reporter=verbose`, 180 files, 2,366 tests, `failed-refresh.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/borsouvertures | same, 270 files, 2,935 tests, `opening-progress.core.test.ts` among them | 0 | PASS |
| C03 | @borso-app/skull-king | same, 54 files, 642 tests | 0 | PASS |
| C04 | @borso-app/banana-rush | same, 43 files, 413 tests | 0 | PASS |
| C05 | @borso-app/borso-fr | same, 30 files, 384 tests | 0 | PASS |
| C06 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed <base> --reporter=verbose`, 40 files, 468 tests, `punch.service.test.ts` and `runner.service.test.ts` among them | 0 | PASS |
| C07 | @borso-app/borsouvertures | same, 5 files, 27 tests | 0 | PASS |
| C08 | @borso-app/skull-king | same, 5 files, 74 tests | 0 | PASS |
| C09 | @borso-app/banana-rush | same, 2 files, 49 tests, `games.controller.test.ts` among them | 0 | PASS |
| C10 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --coverage --reporter=verbose`, 66 files, 520 tests | 0 | PASS |
| C11 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed <base> --reporter=verbose`, `env.test.ts`, 19 tests | 0 | PASS |
| C12 | root tooling | `pnpm exec vitest run --changed <base> --reporter=verbose`, 15 files, 610 tests | 0 | PASS |
| C13 | root tooling, files spawned by path | `pnpm exec vitest run scripts/quality scripts/gates scripts/architecture lint-rules scripts/feature-pipeline-workflow.test.ts --reporter=verbose`, 92 files, 1,895 tests | 0 | PASS |
| C14 | all | Every `*.utils.ts` of the touched workspaces, and every changed `*.core.ts`, has its sibling test | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 5: a `passes` row leaves the entry open | `it('Five ways listed, three refused, and level 2 claimed')` at scripts/quality/dantotsu-ways.core.test.ts:90, `expect(computeEradicationLevel(typed)).toBe('open')` | PASS |
| D02 | Behaviour 5: the same for a removal | `it('is open again once a returned way passes')` at dantotsu-ways.core.test.ts:163, `expect(computeEradicationLevel(returned)).toBe('open')` | PASS |
| D03 | Behaviour 5: a refused row names a mechanism that exists | `it('refuses a mechanism deleted, emptied or named by half its path, in an entry of any date')` at dantotsu-ways.core.test.ts:190, `expect(judge(NEW_ENTRY, ...rows)).toEqual(problems)`. The skipped test is A12 | PASS |
| D04 | Behaviour 6: an identical file is refused | `it('refuses a file staged in a second application, and names both')` at scripts/quality/check-repeated-modules.test.ts:50, `expect(status).toBe(1)`, and `it('refuses a copy that is already committed')` at :60, `expect(check().status).toBe(1)` | PASS |
| D05 | Behaviour 6: a function, a class or a table of values | `it.each(…)('%s the repeated file %j')` at scripts/quality/repeated-module.core.test.ts:83, `toHaveLength(count)` | PASS |
| D06 | Behaviour 6: a root configuration is accepted | `it('passes a file outside the folders of an application, where a tool wants its own')` at repeated-module.core.test.ts:73, `toEqual([])` | PASS |
| D07 | Behaviour 6: a stylesheet is accepted | `it('reads the content id of each source file of the index, and leaves the other files out')` at repeated-module.core.test.ts:24, `expect(readTrackedFiles(index)).toEqual([…])` | PASS |
| D08 | Behaviour 6: a table importing from its application is accepted | The rows `import { A } from '@site/lib/a'`, `'@api/a'`, `'@/a'`, `'@domain/a.core'` and `'../a'` of the same `it.each`, each expecting 0 | PASS |
| D09 | Behaviour 8: two facts or two amounts are refused | `'conditions-live-in-pure-functions (a name does not move a decision)'` at lint-rules/conditions-live-in-pure-functions.test.js:258, whose invalid list holds `const isFull = runners.length >= capacity;` (:299) and `const canPunch = !isLocked && !isPending;`, each expecting `moveToPureFunction` | PASS |
| D10 | Behaviour 8: a pure file may combine facts | `'… (a pure file combines facts)'`, valid `export const canPunch = isOpen && !isLocked;` | PASS |
| D11 | Behaviour 8: the answers of the screens are unchanged, for a passage already recorded | (none found). `send-refusal.core.test.ts` lists 11 refusals and not `already-passed`. The deleted test of `selectPunchError` used a 409 with no body, and nothing replaced it | FAIL (blocking) |
| D12 | Behaviour 8: a catch-up punch is still refused for a loop not run yet | `it('takes the loop being run, and refuses the one after it')` at apps/last-loop-lepin/api/src/punch/punch.core.test.ts:151, `toEqual({ ok: false, reason: 'race-not-started' })` | PASS |
| D13 | Behaviour 9: a failed refresh keeps the page, Last Loop Lepin | `it.each(CASES)('keeps $name as it was when $path fails')` at apps/last-loop-lepin/site/src/routes/failed-refresh.test.tsx:191, `expect(document.body.textContent).toBe(before)` at :198, 14 cases | PASS |
| D14 | Behaviour 9: the same, Banana Rush | `it('keeps the rounds it has read when their refresh fails')` at apps/banana-rush/site/src/lib/game-recap.core.test.ts:156, `toBe('read')` | PASS |
| D15 | Behaviour 9: the same, Skull King and Borsouvertures | **structural:** the screens read `data` before any error, `if (game === undefined) {` at apps/skull-king/site/src/routes/RootPage.tsx:51, and `session.data` alone in Borsouvertures | PASS |
| D16 | Behaviour 9: a first reading that fails shows its error and a way to try again, Last Loop Lepin | (none found). `account-page.core.test.ts` asserts that an unread account waits, for a pending read and a failed one alike | FAIL (blocking) |
| D17 | Behaviour 9: the same, Banana Rush | `it.each(…)('reads %s, paused by a lost network: %s, as %s')` at game-recap.core.test.ts:145, `['error', false, 'failed']`, which `RoundRecap` draws with `ErrorNote` | PASS |
| D18 | Behaviour 11 | `it('still offers the others when only an accent is typed, which searches nothing')` at apps/borsouvertures/site/src/ratings/opening-progress.core.test.ts:64, `toMatchObject({ …, canShowMore: true })` | PASS |
| D19 | Row 08: fewer connections than attempts | `it('holds fewer connections than a refused statement has attempts, …')` at packages/shared/persistence/database/client-options.core.test.ts:33, `expect(max).toBeLessThan(CONFLICTED_WRITE_MAX_ATTEMPTS)` | PASS |
| D20 | Row 08: a header with two tokens is refused | packages/shared/http/bearer-token.core.test.ts:29, `expect(readBearerToken('Bearer one two')).toBeNull()` | PASS |
| D21 | Row 14: a target for every application | `it('holds an application created after a row for every app, unless a row names it')` at scripts/quality/quality-dashboard.core.test.ts:1044, `expect(judgeOpen('skull-king', 1)).toBe('over')` | PASS |
| D22 | Row 14: the second try of a save | `it('writes once more when the browser aborts a write without a reason')` at apps/borsouvertures/site/src/lib/event-store.adapter.test.ts:75, `await expect(listStoredEvents(factory, NOTES)).resolves.toEqual([{ id: 'a', note: 'kept' }])` | PASS |
| D23 | Row 18: the map check follows shared modules | **structural:** CI runs `--check-externals` on the tree. The manifest of Last Loop declares `aws-dsql`, which its files reach through `@borso/shared` alone, so a check that stopped following would print "no file carries" and exit 1, as it did for the planted name of A17 | PASS |

## E. Scale

The services of Borsouvertures did not change. Skull King's changed one import path. Banana Rush's changed the import of the token hash. No repository changed.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `catchupPunch` → `recordPunchUnlessLoopTaken` (apps/last-loop-lepin/api/src/punch/punch.service.ts:79) | Check-then-write | `if (!(await didClaimLoop(executor, punch))) return false;` claims the loop inside the transaction. Concurrent test at punch.service.test.ts, `it('keeps one punch when a catch-up and a live punch land on the same loop at once')`, `expect(await listEditionPunches('lepin-2026')).toHaveLength(1)` | PASS |
| E02 | `createConfirmedRunner` → `claimLowestFreeBib` (apps/last-loop-lepin/api/src/runner/runner.service.ts) | Check-then-write, and five attempts as before | `if (await didClaimBib(executor, runner)) return runner;`, held by `onConflictDoNothing()` on `runnerBibClaimsTable`. `CONFIRMATION_RETRIES = 4` after a first try is the five attempts of the base. Concurrent test at runner.service.test.ts:142, `toEqual([1, 2, 3])` | PASS |
| E03 | `recordAdminPassage`, whose refusal the changed panel reads | Check-then-write | `didInsertPassage` loses the claim. Concurrent test at apps/last-loop-lepin/api/src/passage/passage.controller.test.ts:138-151, `[201, 409]` and `toHaveLength(1)`. What the loser reads is A01 | PASS |
| E04 | `createGame`, `seatJoiningPlayer` → `seatPlayer` (apps/banana-rush/api/src/games/games.repository.ts:126) | Check-then-write | `didClaimLobby`, `didClaimAvatar` and `findFirstSeatClaimed` claim in one transaction. Concurrent tests at games.controller.test.ts:225 and :243, `[201, 201, 409, 409]` and `[201, 409]` | PASS |
| E05 | `claimRematchSeat` → `updatePlayerToken` (games.repository.ts:153) | Check-then-write | One `UPDATE` of one row by its key, `.where(eq(playerTable.id, playerId)).returning()`. Two claims leave one seat and one token, the last. The branch changes the import of the hash alone | PASS |
| E06 | `startRematch` → `seatRematch` | Check-then-write | `startRematchUnlessAnnounced`. Concurrent test at games.controller.test.ts, `it('opens one table when the host taps twice at the same instant')`, `toBe(gamesBefore + 1)` | PASS |
| E07 | Module state: `cachedDatabase` in `buildDatabaseReader`, `holder` in connection-poster.setup.ts:16, `clients` in parameter-store.client.ts:11 | Per-process state | Each holds a client built from the environment. None decides a rule, so two instances differ in nothing a user sees | PASS |
| E08 | Module state: `socketsByConnectionId` in `main.dev.ts` of Skull King and Banana Rush | Per-process state | The development server alone | PASS |

## Blocking findings

- A01 — A passage another organiser has already recorded now answers « Something went wrong. Try again. » in place of « Already punched this loop. ».
- D11 — No test holds the sentence shown for `409 already-passed`.
- A02 — In Last Loop Lepin, a failed first reading leaves the account page and the organiser page blank, and the shotgun page with its title alone.
- D16 — No test of Last Loop Lepin opens a page whose first reading fails.

## Non-blocking findings

- A08 — Two boolean fields without a claim prefix, and `[isA, isB].every(Boolean)`, pass the purity rule.
- A12 — A way held only by a skipped test or a comment is accepted as refused again.
- B01 — `useVoidPunch` writes the cache and never invalidates the key.

## Notes

- Does Behaviour 9 cover pages that never had an error state? If the answer is no, the sentence in the inventory should name the screens it covers, and A02 and D16 fall with it.
- The connection change turns `fetch_types` off for the applications that did not have it, and the commit names the connection limit alone. No query of the four applications read here uses an array column, `.array()`, `ANY(` or `array_agg`, so no wrong result was found.
- `claimRematchSeat` called twice at once by one player hands out two tokens, of which only the last works. No rule of `INVARIANTS.md` speaks of it, and it predates the branch. Is the phone that holds the first one meant to be sent back?
- `readSharedExternals` in `architecture-model.ts` has no unit test. The run over the real tree is what holds it (D23).

## Verdict: FAIL
