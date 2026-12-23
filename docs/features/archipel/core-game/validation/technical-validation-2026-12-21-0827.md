# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: worktree-agent-abaaeb20ccf1e0161, reset onto `claude/festive-knuth-c5cowa`
- Base: 2c841b9892477465685006e67b1cc121a6c4c305
- Run at: 2026-12-21T09:41:30Z
- Round: 2
- Reviewed: 29a7cf276177722e40fbe9a12f1170d7ec4a67ea
- Touched workspaces: `@borso-app/archipel`, `@borso/shared-infra`, `@borso/infra`

The verdict is FAIL, on two blocking findings. The mutation gate fails on four files, and one dismissal in the fix commit gives a reason that is false at this commit. Twelve of the fifteen blocking rows of round 1 are fixed.

How far this review reached:

- Round 2 read `git diff 1d103b258fda1b24414c04e18856149360559798..29a7cf276177722e40fbe9a12f1170d7ec4a67ea`, 71 files, every hunk. `git rev-list --merges` prints nothing for that range.
- The fix commit carries new scope, so categories A and D were walked for the files round 1 never read: `api/src/play/game-event.core.ts`, `api/src/helpers/observability/product-event.adapter.ts`, `site/src/components/organisms/GameLoadStates.tsx`, `site/src/lib/device-language.hook.ts`, `vitest.timeout.config.ts` and `docs/operator-backlog/archipel-sentry-alerts.md`.
- Read in full, beyond the hunks: `play.service.ts`, `games.repository.ts`, `due-work.core.ts`, `socket.service.ts`, `realtime.schema.ts`, and the changed parts of `realtime.service.ts` and `realtime.repository.ts` with their callers.
- 0 use cases routed to `/visual-validation`; out of scope for this report.
- Mutation testing went further than the round asks, because round 1 graded no mutant. 121 of the 185 gated files of the branch are now graded. The 64 files under `apps/archipel/domain` are not, see C08.
- One probe test file was run in this worktree and removed. `git status --short` prints nothing.
- What Aurora DSQL does with two `SELECT … FOR UPDATE` on one row was read this session on the AWS user guide page "Concurrency control in Aurora DSQL". It is quoted in E01.

## A. Correctness vs spec

Rows for the new scope only. The round-1 rows are re-checked in the next table.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Production strategy, Analytics | `game_created`, `seat_claimed`, `game_started`, `game_finished`, `seat_taken_over_by_bot`, `seat_resumed`, each with mode and expansions | apps/archipel/api/src/play/game-event.core.ts:27-29, apps/archipel/api/src/games/lobby.service.ts:133, :191, apps/archipel/api/src/play/play.service.ts:127-133 | `return { event, mode: settings.mode, expansions: settings.expansions };`, `recordProductEvent(describeGameEvent('game_created', game.settings));`, `recordProductEvent(describeGameEvent('seat_claimed', joined.loaded.game.settings));`, and `for (const event of listRecordEvents(record, game.status, game.settings)) { recordProductEvent(event); }` after each commit | PASS |
| A02 | Production strategy, Zero-defect | `StalledGameError`: a live game with a connected human and a deadline passed for more than 60 s | apps/archipel/api/src/play/due-work.core.ts:212-223, apps/archipel/api/src/games/games.service.ts:116, apps/archipel/api/src/play/play.service.ts:299 | `if (RESTING_PHASES.has(state.phase) \|\| presence.connectedSeats.length === 0) return null;` then `(deadline) => now.getTime() - Date.parse(deadline.at) > STALL_THRESHOLD_MILLISECONDS`, reported on `GET /api/games/:code` and on each wake with `reportStall(committed.seen, presence, now);` | PASS |
| A03 | Production strategy, Zero-defect | `IllegalStateError` reaches Sentry with the game code and revision | apps/archipel/api/src/games/games.service.ts:69, apps/archipel/api/src/helpers/observability/error-reporting.adapter.ts:71-77 | `tagGameScope({ gameCode: game.code, revision: game.revision });` in `getGameOrRefuse`, which every game request calls first, and `Sentry.setTags(buildGameTags(scope));` | PASS |
| A04 | Production strategy, Zero-defect | DSQL conflict aborts above the retry budget alert | apps/archipel/api/src/games/games.service.ts:44-60, docs/operator-backlog/archipel-sentry-alerts.md | `addWideEventFields({ conflict_retries_exhausted: true }); throw new ConflictRetriesExhaustedError(…)` and `countInWideEvent('conflict_retries', attempts - 1);`. The Sentry rule itself is an operator task, logged in the backlog file | PASS |
| A05 | Q.O.D. "How is a game stored?" | "a fast read needs the snapshot" | apps/archipel/api/src/games/game-answer.core.ts:122-127, apps/archipel/api/src/games/games.repository.ts:228-237 | `return stored.revision === game.revision ? stored : reduceAll(createInitialState(game.settings), records);`. The snapshot and the revision are written by one `UPDATE`, `.set({ revision: claim.from + 1, status: claim.status, snapshot: claim.snapshot, …})`. The log is still selected in full on each request, see Notes | PASS |
| A06 | Architectural choices "Amazon SES sends account e-mails" | DKIM records at the names SES gives | infra/shared/lib/shared-stack.ts:229 | ``recordName: `${record.name}.`,`` and the snapshot now reads `Fn::Join ["", [ {Fn::GetAtt: [ArchipelMailIdentity…, DkimDNSTokenName1]}, "." ]]` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E05 | `29a7cf276` apps/archipel/api/src/realtime/realtime.service.ts:38-66. Connect and disconnect each run in one transaction that locks the seat row, `await lockSeat(executor, closed.gameCode, closed.seatIndex);`. Presence drops an absence of a connected seat at realtime.service.ts:108. `resumeSeat` and `playAction` end the absence inside the commit, play.service.ts:186-190. Details in E01 and E02 | PASS |
| R02 | A06 | `29a7cf276` apps/archipel/api/src/realtime/presence.core.ts:23-31, `.filter((absence) => !connected.includes(absence.seatIndex))`, so the takeover deadline is no longer built from an absence of a seat that has an open connection | PASS |
| R03 | B03 | `29a7cf276` realtime.service.ts:39 and :55, `return await runRealtimeTransaction(async (executor) => {` owns the three-table write of `leaveConnection` and the two-table write of `enterConnection` | PASS |
| R04 | B05 | `29a7cf276` apps/archipel/api/src/realtime/INVARIANTS.md:29-38 and apps/archipel/api/src/play/INVARIANTS.md:28-33. Both rules hold under the two interleavings of round 1, and each new rule names a test that asserts it, see B04 | PASS |
| R05 | D20 | `29a7cf276` apps/archipel/api/src/realtime/socket.service.test.ts:258, :280 and :297, see D01 and D02 | PASS |
| R06 | A23 | `29a7cf276` infra/shared/lib/shared-stack.ts:229, and `it('names each DKIM record with the full host name SES gives, never followed by the zone again')` at infra/shared/test/unit/shared-stack.test.ts:350, which asserts `'Fn::Join': ['', [{ 'Fn::GetAtt': [identityId, \`DkimDNSTokenName${token}\`] }, '.']]` | PASS |
| R07 | C03 | `29a7cf276` apps/archipel/api/src/play/outcome-draw.core.test.ts:67-75 and apps/archipel/vitest.mutation.config.ts:28. The whole-app dry run now passes, `Initial test run succeeded. Ran 1609 tests in 5 minutes and 7 seconds`. Mutants are graded for the first time and the gate fails on four files, see C05 to C07 | FAIL (blocking) |
| R08 | A28 | `29a7cf276` game-event.core.ts and the four call sites of A01. `it('records the six analytics events of a game, each with its mode and expansions')` at apps/archipel/api/src/play/play.controller.test.ts:359 | PASS |
| R09 | A29 | `29a7cf276` due-work.core.ts:201-223. `it('reports a StalledGameError once a wake comes more than 60 s after a due deadline while a human is connected')` at play.controller.test.ts:395, and the boundary at 60 s and 61 s at apps/archipel/api/src/play/due-work.core.test.ts:338 | PASS |
| R10 | A30 | `29a7cf276` games.service.ts:69 and error-reporting.adapter.ts:71-81. No test reads the tag from a game request, see Notes | PASS |
| R11 | A31 | `29a7cf276` games.service.ts:44-60. `it('marks a write whose conflicts ran past the retry budget, so an alert can read it')` at play.controller.test.ts:428 asserts `expect(exhausted.fields.conflict_retries_exhausted).toBe(true);` | PASS |
| R12 | E03 | `29a7cf276` apps/archipel/api/src/games/games.controller.test.ts:76, three joins held on the `game` table then released at once, see E04 | PASS |
| R13 | D38 | the same test, see D04 | PASS |
| R14 | D26 | `29a7cf276` games.controller.test.ts:96, see D03 | PASS |
| R15 | B04 and B08, dismissed: "each moves a transaction or a read across the groups and accounts slices, and apps/archipel/api/src/groups/groups.service.ts holds the behaviour with its tests as is" | Checked. `groups.repository.ts` imports `gameTable` and `seatTable` from `../games/games.schema`, and `accounts.repository.ts:5-6` imports `seatTable` and `friendGroupMemberTable`, so each function does cross slices. `groups.controller.test.ts` ran 11 tests green in C02. `docs/standards/11-database.md`, *Transactions*, also shows a repository opening its own transaction as an accepted shape | PASS |
| R16 | E04, E06 and E08, dismissed: "the report rates them non-blocking and the pull request lists them" | The first half holds. The second does not at this commit. `gh api 'repos/{owner}/{repo}/pulls?state=all&per_page=30' --jq '.[] \| select(.head.ref=="claude/festive-knuth-c5cowa")'` prints nothing, so no pull request exists and nothing lists the three rows. `docs/operator-backlog/archipel-sentry-alerts.md:3` of the same commit reads "pull request not open yet". No file of the commit lists them either: `ls docs/features/archipel/core-game/validation` holds the round-1 report alone. The reason that ships in the history describes a document that does not exist | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 63 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -nP '\bas\s+(?!const\b\|unknown\b)\w'` on the same files | every `any` hit is a test title or `expect.any(Function)`; every `as` hit is prose, an import alias, or `['game_finished' as const]` at game-event.core.ts:39 | PASS |
| B03 | Standards checklist: "`reviewer` checks that a workflow writing more than one table wraps the writes in one transaction owned by the service" (11), whose section adds "Take the executor as a required argument rather than an optional one" | read in full | `executor: DatabaseExecutor = getDatabase(),` at apps/archipel/api/src/realtime/realtime.repository.ts:64 and :118. `leaveConnection` decides the absence from these two reads, and a caller that drops the argument reads outside the transaction with no error. Introduced: this branch, in the fix commit; Fix size: 2 call sites | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" and "that each test named under a rule asserts that rule" (01) | the three changed `INVARIANTS.md` read in full | Five new or reworded rules. Each names a test that exists and asserts it: games/INVARIANTS.md:23 › games.controller.test.ts:76; play/INVARIANTS.md:31 › socket.service.test.ts:297; play/INVARIANTS.md:41 › reaction-rate.core.test.ts:42; realtime/INVARIANTS.md:33 › socket.service.test.ts:258; realtime/INVARIANTS.md:36 › socket.service.test.ts:280. The reaction rule now says "through one API instance", which is what the code does | PASS |
| B05 | Standards checklist: derived types (03), `svh` (08), route owns no layout primitive (05), site limit restating an API limit (02), negated boolean (01) | read in full | The round-1 rows B07, B09, B10, B11 and B13 are fixed: `Pick<typeof seatTable.$inferSelect, …>` at groups.repository.ts:16, `min-h-svh` on the six screens, `if (game.isPending) return <GameLoading />;` at GamePage.tsx:38, `MAXIMUM_NICKNAME_LENGTH` in `domain/game-settings.types.ts:54`, `isLeaderboardEmpty` and `hasFailedToLoad`. No new finding in the new files | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 1d103b258fda1b24414c04e18856149360559798 --coverage --reporter=verbose` | 0. 43 files, 348 tests, coverage 100 on every column, among them `game-event.core.test.ts`, `due-work.core.test.ts`, `presence.core.test.ts`, `SettingsScreen.test.tsx` | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 1d103b258fda1b24414c04e18856149360559798 --reporter=verbose` | 0. 13 files, 103 tests, among them `socket.service.test.ts` (14), `play.controller.test.ts` (17), `games.controller.test.ts` (14), `groups.controller.test.ts` (11) | PASS |
| C03 | @borso/shared-infra | `pnpm --filter @borso/shared-infra exec vitest run --changed 1d103b258fda1b24414c04e18856149360559798 --coverage --reporter=verbose` | 0. `test/unit/shared-stack.test.ts`, 46 tests, the DKIM name test among them | PASS |
| C04 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed 1d103b258fda1b24414c04e18856149360559798 --reporter=verbose` | 0. `test/unit/cf-host-routing-function.test.ts`, 18 tests, among them "rewrites an Archipel deep link, such as a game screen, to its bundle index.html" | PASS |
| C05 | @borso-app/archipel | `scripts/mutate-changed.sh 1d103b258fda1b24414c04e18856149360559798 apps/archipel` | 1. `[mutate-changed] archipel: 13 file(s)`: 761 killed, 0 survived, 5 no coverage, `Final mutation score 99.35 under breaking threshold 100`. The five are every mutant of the new `site/src/lib/device-language.hook.ts` (:12, :14, :15, :17, :21). Its only test is `SettingsScreen.test.tsx`, which the mutation project does not include (`site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}` at vitest.mutation.config.ts:26). The twelve API files score 100. The script's second run, the whole-app dry run, passed | FAIL (blocking) |
| C06 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec stryker run --mutate <the 27 gated files of api/src/accounts and api/src/bots>` | 1. 1825 mutants, 1822 killed, 1 timeout, 2 survived, score 99.89. Both in apps/archipel/api/src/bots/expert-search.core.ts: `:203 if (!BUILDING_PHASES.has(view.phase)) return baseline;` → `if (false) return baseline;` and `:205 search.value >= WIN_VALUE && search.first !== null` → `search.value >= WIN_VALUE && true`. Round-1 code, graded here for the first time | FAIL (blocking) |
| C07 | @borso-app/archipel | the same command on the 94 other gated files of `api/src` and `site/src` | 1. 5058 mutants tested, 5018 killed, 11 timeouts, 3 survived, 25 no coverage, 1 error, score 99.45. Survived: apps/archipel/site/src/lib/navigation.core.ts `:52 match?.[1]?.toUpperCase()` → `match?.[1].toUpperCase()`, `:54 match?.[2] === 'stats'` → `match[2] === 'stats'`, `:55 match?.[2] === 'replay'` → `match[2] === 'replay'`. No coverage: 20 mutants, every one of apps/archipel/site/src/components/organisms/board-camera.hook.ts, which has no `board-camera.hook.test.tsx`, and the 5 of C05. The error is one mutant of `live-game.hook.ts`, which Stryker does not count against the score | FAIL (blocking) |
| C08 | @borso-app/archipel | the 64 gated files under `apps/archipel/domain` | not run. `scripts/mutate-changed.sh 2c841b9892477465685006e67b1cc121a6c4c305 apps/archipel` selected 185 files and 10 452 mutants, and Stryker printed `elapsed: ~14m, remaining: ~4h 20m` at 2087 tested, past what one background run here may last. It was stopped and replaced by C06 and C07 | UNVERIFIABLE |
| C09 | every `*.utils.ts` has a sibling `*.utils.test.ts` | `git diff --name-status` of the round | the round adds no `*.utils.ts` | PASS |

No `pnpm-lock.yaml` or catalog version changed in the round, so no run without `--changed` was owed.

## D. Test coverage of spec

Rows for the use cases round 1 failed, and for the new scope.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Edge: the player takes the seat back and receives the full state, when the old socket closes while the new one opens | `it('keeps a seat present when its old socket closes while its new one opens')` at apps/archipel/api/src/realtime/socket.service.test.ts:258, which holds the `seat` rows, starts the disconnect, then the connect. `expect((await listAbsences(hosted.code)).filter((absence) => !absence.isEnded)).toStrictEqual([]);` and, 30 s later, `expect((await advance(hosted.code, revision, hostToken)).view.revision).toBe(revision);` | PASS |
| D02 | Edge: the player takes the seat back with one tap, with no socket | `it('ends the absence of a seat resumed over HTTP with no socket, so the next wake keeps it')` at socket.service.test.ts:297. `expect(await listAbsences(hosted.code)).toStrictEqual([{ seatIndex: 1, isEnded: true }]);` and the next wake's records `.not.toContain('seat-taken-over')` | PASS |
| D03 | Edge: a guest opening the link of a started game watches as a spectator | `it('lets a guest opening the link of a started game watch as a spectator')` at apps/archipel/api/src/games/games.controller.test.ts:96. `expect(late.seatToken).toBeNull();` and `expect(late.view.viewer).toStrictEqual({ kind: 'spectator' });` | PASS |
| D04 | Test strategy, Concurrency: "a seat claimed twice" | `it('gives the last open seat to one of several guests joining at once, and the others watch')` at games.controller.test.ts:76. `expect(joins.filter((joined) => joined.seatToken !== null)).toHaveLength(1);` and `expect(await listTokenHashes(hosted.code)).toHaveLength(2);` | PASS |
| D05 | Happy 9, new scope: a game read from its snapshot answers as one reduced from its log | `it('answers the same from the stored snapshot as from the log it was reduced from')` at apps/archipel/api/src/play/play.controller.test.ts:437. `expect(await readGameView(game.code, game.tokens[0])).toStrictEqual(fromSnapshot);` after `moveSnapshotOffRevision` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `leaveConnection` → `openAbsence` against `enterConnection` → `closeAbsences` (apps/archipel/api/src/realtime/realtime.service.ts:38-66) | Check-then-write: "this was the seat's last connection" | Both now run in one transaction and take `SELECT … FOR UPDATE` on the seat row before the read that decides (`lockSeat`, realtime.repository.ts:32-42). On Postgres the second waits, then reads the first's commit. On Aurora DSQL the AWS guide says the clause "conflicts with any concurrent write to the row, and with concurrent FOR UPDATE or FOR KEY SHARE reads", the last to commit failing with `OC000`, and the client retries a transaction on that code (`retryingConflictAbortsOf`, apps/archipel/api/src/database/client.ts:85). A second layer holds whatever the rows say: `absences: listUnconnectedAbsences(absences, connections)` at realtime.service.ts:108. Concurrent test at socket.service.test.ts:258, which fails unless both wait on the held `seat` rows; the stale-absence case at :280 | PASS |
| E02 | `resumeSeat` and `playAction` → `endAbsences` (apps/archipel/api/src/play/play.service.ts:186-190, :206-210, :225-229) | A seat resumed over HTTP is taken again at the next wake | `await context.onApplied?.(executor, committed);` at play.service.ts:118 closes the absence in the transaction that appends `seat-resumed`. Test at socket.service.test.ts:297 | PASS |
| E03 | the same path, when the seat is not taken over yet | The absence ends only when a `seat-resumed` record is appended | Failing case, run as a probe: seat 0's socket closes at 10:00:00, seat 0 posts a legal action with its token at 10:00:10 and gets 200, and seat 1's `POST /advance` at 10:00:30 appends `{"type":"seat-taken-over","seat":0,"reason":"absent"}` while `seat_absence` still holds the open row. `resumeIfTakenOver` answers no entry for a seat still held by its human, so `onApplied` never runs. The seat's next action gives it back and ends the absence, so it happens once per dropped socket | FAIL (non-blocking) |
| E04 | `joinGame` → `didClaimSeat` (apps/archipel/api/src/games/lobby.service.ts:173, games.repository.ts:159-169) | Two guests claim the last seat | Held by the `seat` primary key, `.insert(seatTable).values(seat).onConflictDoNothing().returning(…)`. Concurrent test at games.controller.test.ts:76, `runWithWritesToTableHeld('game', CONCURRENT_JOINS, …)` around three joins in `Promise.all` | PASS |
| E05 | `createGroup` → `didInsertGroup` (apps/archipel/api/src/groups/groups.repository.ts:141-166) | Two groups for one finished game | Held by one conditional update whose `RETURNING` decides, `.where(and(eq(gameTable.code, group.gameCode), isNull(gameTable.groupId))).returning({ code: gameTable.code }); if (claimed.length === 0) return false;`, before the group row is written. Concurrent test at groups.controller.test.ts:82, `expect(new Set(groups.map((group) => group.id)).size).toBe(1);` | PASS |
| E06 | `appendChosen` → `didAppendRecord`, now read back by `restoreState` (game-answer.core.ts:122-127) | A snapshot of another revision served as the state | The snapshot is used only when `stored.revision === game.revision`, and both are set by the one `UPDATE … WHERE revision = from` of games.repository.ts:228-237. The lobby rewrites both settings and snapshot in `updateLobbySettings`. The concurrent test of round 1 at play.controller.test.ts:170 still passes | PASS |
| E07 | Module-level state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed API files | `sentAtBySender` (reaction.service.ts:13) and `isColdStart` (wide-event.adapter.ts:23, unchanged). The map now forgets quiet senders at reaction.service.ts:33-35, and play/INVARIANTS.md:37 states the limit per instance. The spec states no number for it | PASS |

## Blocking findings

- R07, C05, C06, C07 — The mutation gate fails. Five mutants survive, at `api/src/bots/expert-search.core.ts:203` and `:205` and `site/src/lib/navigation.core.ts:52`, `:54` and `:55`. Twenty-five mutants have no covering test in the mutation project: all 5 of the new `site/src/lib/device-language.hook.ts` and all 20 of `site/src/components/organisms/board-camera.hook.ts`.
- R16 — The fix commit dismisses E04, E06 and E08 because "the pull request lists them". No pull request exists for the branch and no committed file lists them.

## Non-blocking findings

- B03 — `listOpenConnections` and `findTableFacts` take the executor as an optional argument that defaults to the client.
- E03 — A seat whose socket is down and whose player acts over HTTP inside the 30 s is still taken over once.

## Notes

- C08 is UNVERIFIABLE: whether a mutant survives in the 64 gated files of `apps/archipel/domain` is unknown. The run that would say was stopped on Stryker's own estimate of more than four hours.
- The CI `mutation` job has `timeout-minutes: 10` (.github/workflows/ci.yml:421) and runs `scripts/mutate-changed.sh origin/main` from an empty incremental file on a first push. Here that command instrumented 10 452 mutants, its dry run alone took 5 min 7 s, and 2087 mutants took 14 min on 4 runners. Stryker writes its incremental file only when a run completes. Can that job finish on a GitHub runner, whose speed was not measured?
- R10: `tagGameScope` is asserted alone, in `error-reporting.adapter.test.ts:211`. `grep -rn tagGameScope apps/archipel/api/src --include='*.test.ts'` names no other file, so removing games.service.ts:69 fails no test. Should one back-e2e test read the tag from a failing game request?
- A05: `loadGame` still selects every `game_action` row before `restoreState` ignores them (games.service.ts:74-75), and every answer still carries the whole log. Round 1's question on the size of a six-seat rush log stays open.
- A02: an open `socket_connection` row is the only proof of a connected human. A locked phone whose socket API Gateway has not yet closed counts as connected, so the first read after it wakes reports a `StalledGameError`. Is an alert on the first occurrence wanted for that case?
- R15: the fix commit added the group claim to `didInsertGroup`, which still carries `// @FollowsBlueprint repository-owned-transaction`, the blueprint that lends an executor and writes nothing. The dismissal covers it, and round 1's B16 on `SettingsScreen` is fixed by `device-language.hook.ts`.
- `readSnapshot` (apps/archipel/api/src/history/history-entry.core.ts:31-43) accepts any object with a `seats` array and a `winner` key as a `GameState`. The fix did not touch it, and it now feeds every live read. Is a stored snapshot trusted enough for that?
- The round-1 notes on the Expert bot's open Q.O.D. row, the missing worst-case size test, the start reading its roster before the revision claim, the unbounded guest rows and the bot's trade threshold are unchanged by this round.

## Verdict: FAIL
