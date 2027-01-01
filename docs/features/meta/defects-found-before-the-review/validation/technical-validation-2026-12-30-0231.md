# Technical validation — Defects found before the review (archipel, talos, mois-des-darons)

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7
- Run at: 2026-12-30T02:48:00Z
- Round: 1
- Reviewed: 7bb7064ba1f9c4b5650094053410246ef06e8dc7
- Touched workspaces: @borso-app/archipel, @borso-app/talos, @borso-app/mois-des-darons

The last report, [`technical-validation-2026-12-29-2215.md`](./technical-validation-2026-12-29-2215.md), is a round 2 that passed. This is a round 1 on the revision made since, read as `git diff 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7...HEAD`. It holds six commits on these three applications: `e9745f817`, `d171159d9`, `e8f0ffd8d`, `eeb128b7c`, `b9fed69b5` and `052ae1cde`. No merge of `main` is above the base.

The brief limits this report to the three applications. The earlier commits of the branch on them belong to `../../one-logging-for-every-application/` and `../../sends-that-carry-their-subject/`, which hold their own reports. Behaviours 1 to 7, 11 and 12, `packages/shared/`, and the tooling are left to the other validators. The shared modules were read only to compare what these applications get with what they had.

0 use cases routed to /visual-validation; out of scope for this report. The *Success* figure is future and has no row.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 16, behaviour 9 | An Archipel page already read stays when its refresh fails | apps/archipel/site/src/routes/game-page.core.ts:26; group-view.core.ts:65; history-view.core.ts:67; replay-view.core.ts:64; account-view.core.ts:28; StatisticsScreen.tsx:208; GameSummaryScreen.tsx:103; GroupsScreen.tsx:47 | `if (isGameGone(error)) return { kind: 'missing' };` then the cache decides; `isFailureShown: group.isLoadingError \|\| leaderboard.isLoadingError` | PASS |
| A02 | Behaviour 9, row 16 | "A first reading that fails still shows its error and a way to try again", in every application | apps/archipel/site/src/routes/game-page.core.ts:27; apps/archipel/site/src/components/organisms/GameLoadStates.tsx (`GameMissing`) | `if (cache === undefined) return error === null ? { kind: 'loading' } : { kind: 'missing' };`. Failing case, rendered in a probe: `GET /api/games/KX7PQ` answers 500 on the first read of a game that exists → the page says « Cette partie n’existe pas ou n’existe plus. » and its only button is « Retour à l’accueil ». The spec asks for the error and a way to try again. `useGame` sets `retry: false` (game.queries.ts:91), so one failed request is enough. Introduced: pre-existing, kept by the rewritten decision. Fix size: three files (the stage, the screen, its text) | FAIL (blocking) |
| A03 | Row 16, behaviour 9 | A Talos page already read stays when its refresh fails | apps/talos/site/src/components/organisms/auth-panel.core.ts:11; ScanSettings.tsx:17 | `today.data === undefined && today.isError ? (` | PASS |
| A04 | Row 17, behaviour 10 | Talos's sign-in page offers « Réessayer » when the first reading of the session failed | apps/talos/site/src/components/organisms/AuthPanel.tsx:131 | `{session.data === undefined ? ( <QueryState isPending={session.isPending} onRetry={() => void session.refetch()} />` | PASS |
| A05 | Row 16, behaviour 9 | A Mois des darons page already read stays, and a list still loading is not called a failure | apps/mois-des-darons/site/src/lib/queries/failed-reads.core.ts; AssistantConnections.tsx | `reads.some((read) => read.data === undefined && read.isError)`; `{connected.data?.grants.length === 0 ? (` | PASS |
| A06 | Row 15, behaviour 8 | Decisions sit in pure files | `.oxlintrc.json:510` | `"borso/conditions-live-in-pure-functions": "error"`; oxlint on the three applications exits 0 | PASS |
| A07 | Behaviour 8 | What each Archipel screen and API answers is unchanged, rows 16 and 17 aside | game-answer.core.ts `refuseLobbyChange`; game-dock.core.ts; lobby-screen.core.ts; absence-sheet.core.ts; replay-playback.core.ts; seat-stack.core.ts; log-line.core.ts | Each old condition compared with its new function. `if (isHostChange && seat !== request.hostSeat) return 'not-host';` is still the first refusal | PASS |
| A08 | Behaviour 8 | Same for Talos | memory-changes.core.ts:67; memory-changes-response.core.ts; secret-cache.core.ts; whole-lines.core.ts; focus-choice.core.ts; commitment-tabs.core.ts | `return attempt < MAXIMUM_CONFLICT_ATTEMPTS && conflictSchema.safeParse(failure).success;` is the negation of the old `attempt >= MAXIMUM \|\| !isRetryableConflict(error)` | PASS |
| A09 | Behaviour 8 | Same for Mois des darons | board-layout.core.ts; proof-access.core.ts; goal-starburst.core.ts; board-faces.core.ts; first-admin.core.ts | `if (goalPoints === null) return phase === 'over' ? 'hidden' : 'pickable';` gives the four old outcomes | PASS |
| A10 | Rows 06 and 08, dantotsu a-new-application-was-a-copied-folder | The files these applications copied now come from `packages/shared`, with the same settings | apps/archipel/api/src/database/client.ts; apps/talos/api/src/database/client.ts; apps/talos/api/src/main.ts | `export const { getDatabase } = buildDatabaseReader(schema, ARRAY_TYPES);`; Talos still reports as `stage: 'prod'`. No array column exists in Archipel or Mois des darons, so `fetch_types: false` changes no answer there | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "`reviewer` checks the choice between `.core.ts` and `.utils.ts`" | read in full | `// @FollowsBlueprint utils-pure-module` at apps/talos/api/src/database/array-types.core.ts:25. The file holds Postgres type numbers, no name of the application, and copies the blueprint of a `.utils.ts`. Introduced: this branch; Fix size: one file and its two importers | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | each changed source file | No other finding. Rules the site and the API both read moved to `domain/`: `isSeatCount` (apps/archipel/domain/seat-count.core.ts) and `isBoardComplete` (apps/mois-des-darons/domain/board-layout.core.ts) | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | Every match is an import alias, a comment or a string | PASS |
| B04 | Lint and types | `pnpm exec oxlint apps/archipel apps/talos apps/mois-des-darons`; `pnpm --filter <pkg> exec tsc --noEmit` for each | exit 0 for the four commands | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 6461a2cfb11c70fb9199c4fcc1dac63823bdb7e7` prints nothing and exits 1, so every suite below was run. `<base>` is that SHA. The lockfile moved dependencies of the three applications, so the core suites also ran whole.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `run test:core --changed <base> --coverage --reporter=verbose` (141 files, 1839 tests, `failed-refresh.test.tsx` and `game-page.core.test.ts` among them) | 0 | PASS |
| C02 | @borso-app/talos | same (75 files, 781 tests, `AuthPanel.test.tsx` and `ScanSettings.test.tsx` among them) | 0 | PASS |
| C03 | @borso-app/mois-des-darons | same (66 files, 561 tests, `failed-refresh.test.tsx` and `failed-reads.core.test.ts` among them) | 0 | PASS |
| C04 | @borso-app/archipel | `run test:core --coverage` (363 files, 3845 tests) | 0 | PASS |
| C05 | @borso-app/talos | `run test:core --coverage` (215 files, 1873 tests) | 0 | PASS |
| C06 | @borso-app/mois-des-darons | `run test:core --coverage` (218 files, 1838 tests) | 0 | PASS |
| C07 | @borso-app/archipel | `run test:e2e --changed <base> --reporter=verbose` (13 files, 153 tests) | 0 | PASS |
| C08 | @borso-app/talos | same (37 files, 305 tests) | 0 | PASS |
| C09 | @borso-app/mois-des-darons | same (26 files, 227 tests) | 0 | PASS |
| C10 | the three | every `*.utils.ts` has its sibling `*.utils.test.ts` | – | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 8: a decision outside a pure file is refused in these applications | **structural:** `.oxlintrc.json:510` sets the rule to `error`. Its own tests belong to the tooling validator | PASS |
| D02 | Behaviour 8: the answers are unchanged | Each new function has a test at its bounds, and the e2e suites pass. For the lobby: `keeps the settings and the bots to the host, before any other refusal`, `expect(refuseLobbyChange(change({ seat: 1, changesSettings: true }))).toBe('not-host')` at apps/archipel/api/src/games/game-answer.core.test.ts:349 | PASS |
| D03 | Behaviour 9, Archipel: a failed refresh keeps the page | `keeps $name as it was`, ten cases, `expect(document.body.textContent).toBe(before)` at apps/archipel/site/src/routes/failed-refresh.test.tsx:192 | PASS |
| D04 | Behaviour 9, Archipel: a first reading of a game that fails shows its error and a way to try again | None. `misses one it could not read` asserts the opposite: `expect(stageOf({ data: undefined, error: CUT })).toStrictEqual({ kind: 'missing' })` at apps/archipel/site/src/routes/game-page.core.test.ts:19, where `CUT` is a 500 | FAIL (blocking) |
| D05 | Behaviour 9, Archipel: the other first readings that fail show their error | The screen walk opens « history, failed », « summary, failed », « statistics, failed », « replay, failed », « groups, failed » and « group, failed », each with `shows: '[role=alert]'`, from apps/archipel/test/screens/screen-walk.ts:456. The account: `expect(await screen.findByText(translate('unreachable')))` in AccountScreen.test.tsx:609. The walk was read, not run here: it is CI's | PASS |
| D06 | Behaviour 9, Archipel: and a way to try again | Group: `expect(listButtonNames()).toContain(translate('retry'))` at GroupScreen.test.tsx:290. Account: the click on `retry` in AccountScreen.test.tsx:619. No assertion names the button of the list of groups, the history, the statistics, the summary or the replay. Failing case: remove `{t('retry')}` and its button from StatisticsScreen.tsx → no test names it (grep over the site, `test/` and `browser/`). Measured: with the whole failure block of StatisticsScreen, GameSummaryScreen and GroupsScreen switched off, every test of `history/`, `groups/` and `routes/` passed, and so did `whole-names`, `outside-game-surfaces` and `SheetPanel`, the other tests that name these screens | FAIL (non-blocking) |
| D07 | Behaviour 9, Talos: a failed refresh keeps the page | `keeps the sign-in button when a later read of the session fails` at AuthPanel.test.tsx:147, `expect(screen.getByRole('button', label)).toBeTruthy()`; `stays on the screen when a later read of the day fails` at ScanSettings.test.tsx:40, assertion at :48 | PASS |
| D08 | Behaviour 9, Talos: a first reading that fails offers to try again | `offers to read the day again when it never was` at ScanSettings.test.tsx:51, `findByRole('button', { name: 'Réessayer' })` at :53 | PASS |
| D09 | Behaviour 9, Mois des darons: a failed refresh keeps the page | `keeps the assistants a member connected, beside the failure`, `expect(screen.getByText('Claude')).toBeTruthy()` at apps/mois-des-darons/site/src/routes/failed-refresh.test.tsx:73; the empty list at :83; a list still loading at :94 | PASS |
| D10 | Behaviour 9, Mois des darons: a first reading that fails offers to try again | `offers to try again when the tasks cannot be read` at TasksPage.test.tsx:539; the session at RootPage.test.tsx:124; the boards at BoardsPage.test.tsx:393 | PASS |
| D11 | Behaviour 10: Talos's sign-in page offers « Réessayer » | `offers to read the session again when its first read failed` at AuthPanel.test.tsx:161, which clicks it and finds the sign-in button | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `changeLobby` → `applyLobbyChange` (apps/archipel/api/src/games/lobby.service.ts) | Check-then-write: the colour, the seat count and the bots are decided from `listSeats` | Held by the conditional write that comes first, `update(gameTable).set({ status: 'lobby' }).where(… eq(gameTable.status, 'lobby'))` in `didHoldLobby` (games.repository.ts:176). It makes every change of one lobby write the same row, and the loser is retried by `retryGameWrite`. Concurrent test: `gives a colour to one of two seats picking it at once, and refuses the other`, games.controller.test.ts:414 | PASS |
| E02 | `createGame`, `joinGame`, `openOwnSeat` (lobby.service.ts, seat-claim.service.ts) | Only the name of the token hash changed | Concurrent tests at games.controller.test.ts:83 (last open seat) and :116 (one player claiming twice) | PASS |
| E03 | `applyChanges` (apps/talos/api/src/memory/memory-changes.service.ts:267) | Check-then-write: a batch already applied | Held by the claim `didClaimBatch` on the idempotency key, in the transaction of the first chunk. Concurrent tests at agent.controller.test.ts:159 and :177 | PASS |
| E04 | `editStoredDraft` (drafts.service.ts), `editProposal` (proposals.service.ts) | Only the reading of `memory-conflict` moved | Concurrent tests at drafts.controller.test.ts, `lets one of two status changes sent together win, and refuses the other`, and proposals.controller.test.ts:359 and :380 | PASS |
| E05 | `declareSuccess` (apps/mois-des-darons/api/src/successes/successes.service.ts) | Check-then-write: the limit is counted from `listValidDeclarations` | Held by the upsert of the member's row on the primary pair, `onConflictDoUpdate({ target: [memberTaskTable.taskId, memberTaskTable.memberId] …` (successes.repository.ts:52), written before the count. Concurrent test: `writes one success and refuses the other`, successes.controller.test.ts:150 | PASS |
| E06 | `cachedPseudos` (first-admin.service.ts:7) and `holder.cache` (apps/talos/api/src/helpers/secrets/secrets.setup.ts) | Per-process state | Read caches of a parameter, one and five minutes as before. No rule of the application counts on them | PASS |
| E07 | `cachedDatabase`, now inside `buildDatabaseReader` | Per-process state | One client per process, as before. The DSQL client now opens fewer connections than a refused statement has attempts | PASS |

## Blocking findings

- A02 — the first read of an Archipel game that fails says the game does not exist, and offers no way to try again.
- D04 — the test of that case asserts the wrong screen.

## Non-blocking findings

- B01 — `array-types.core.ts` carries the blueprint of a `.utils.ts` and no name of the application.
- D06 — on five Archipel screens, no assertion names the « Réessayer » button of a failed first reading.

## Notes

- A02 predates the branch. It is blocking because behaviour 9 says "in every application" and row 16 names this very symptom, a game in progress that reads as one that does not exist. In production the live connection may bring the game back afterwards. That was not measured.
- Mois des darons now reads its first-admin parameter with `WithDecryption: true`. A plain parameter ignores the flag. Whether the stored one is plain was not checked.
- The probes ran in this worktree and every file was put back.

## Verdict: FAIL
