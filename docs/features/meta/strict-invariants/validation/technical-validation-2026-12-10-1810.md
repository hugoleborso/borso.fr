# Technical validation — Strict invariants

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (meta change, plan passed as `none`)
- Branch: claude/strict-invariants-17969220744624
- Base: 6c99dbc8c6dd4b82a74b59ed5725faa1eb22f6d8
- Run at: 2026-12-10T18:15:28Z
- Round: 2
- Reviewed: 9b299aed14cf3eb755a300d8a5c5f3a5f9c3fe95
- Touched workspaces: @borso-app/banana-rush, @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, @borso/shared

Round 2 reads `git diff 0bc36eb52808f1059cf46ef70c74bbc45615d670..9b299aed14cf3eb755a300d8a5c5f3a5f9c3fe95`, three commits (b4eb43ae5, 9f1490f44, 9b299aed1). No merge commit sits in the range. During the review HEAD moved to `f920827a1` (`fix(last-loop-lepin): show the runner form's error and fit the edition dates at 375 px`), the visual validation's commit. It touches only `RunnerAdminPanel.tsx`, `EditionFormFields.tsx` and two documents. This report reviews `9b299aed1` and does not read that commit. Every probe restored its files with `git checkout HEAD --` and left the tree clean.

The fix commits carry no new scope beyond files round 1 already read, apart from the new claim table `runner_bib_claims` and the new constant `BIB_TAKEN_REASON`, which are the fixes for B11/E02 and B07. Category A gets rows only for what the fixes change. The spec gained Behaviour 9 (the screens hook). Round 1 already read its file in Notes and graded it in C13/C14. The file has not changed since, so it gets no new row. 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 2 | A rule a new path cannot break leaves INVARIANTS.md, and its test stays | apps/last-loop-lepin/api/src/runner/INVARIANTS.md (removed lines); runner.service.test.ts:62 | Removed `A runner's slug is unique inside one edition, even when two creations arrive at once.` The primary key `(edition_slug, slug)` holds it (runner.schema.ts:17, `primaryKey({ columns: [table.editionSlug, table.slug] })`). No new route can bypass that key, so the rule answers no. The test `createRunner answers RunnerAlreadyExistsError to the second of two simultaneous creates` stays and passes (C03). No commit message names this removal. | PASS |
| A02 | Behaviour 7 | Two last-loop-lepin runners of one edition never share a bib, held at write time | runner.service.ts:56-69; runner.repository.ts:20-29; runner.schema.ts:21-29 | `await runInOneTransaction(async (executor) => { if (!(await didInsertRunner(executor, runner))) { throw … } await claimBibUnlessTaken(executor, runner); });` / `.insert(runnerBibClaimsTable)….onConflictDoNothing()` / `primaryKey({ columns: [table.editionSlug, table.bib] })`. A lost claim throws `RunnerBibTakenError` inside the transaction, so the runner row rolls back. `seedRunner` (line 120) claims the bib the same way. `deleteAllEditionRunners` deletes the claims with the runners (repository.ts:51-54), so removing a setup edition frees its bibs. | PASS |
| A03 | Behaviour 7 | The migration keeps the bibs production already holds | migrations/0004_one_bib_per_edition.sql:11-17 | `CREATE TABLE "runner_bib_claims" (… PRIMARY KEY("edition_slug","bib"))`, then after `--> statement-breakpoint`: `INSERT INTO "runner_bib_claims" … SELECT "edition_slug", "bib", "slug" FROM "runners" WHERE "bib" IS NOT NULL ON CONFLICT DO NOTHING;`. `scripts/check-migration-sql-dsql-compat.sh` exit 0. | PASS |
| A04 | Behaviour 7 | A pragma song drops the Spotify track of its old Deezer track, decided inside the write | apps/pragma/api/src/songs/songs.repository.ts:234-246; songs.service.ts:185-188 | `spotifyTrackId: sql\`CASE WHEN ${songTable.deezerTrackId} IS DISTINCT FROM ${updates.deezerTrackId} THEN NULL ELSE ${songTable.spotifyTrackId} END\``. It applies only when the save names a Deezer track and no Spotify track. `withResolvedSpotifyTrack` still runs first, so a track resolved from ISRCs wins, as before. | PASS |
| A05 | Behaviour 8 | The admin reads that the bib is taken, and the wire reason is spelled once | apps/last-loop-lepin/domain/runner-limits.core.ts:6; runner.controller.ts:54; admin-errors.core.ts:59 | `export const BIB_TAKEN_REASON = 'bib-taken';` / `reason: BIB_TAKEN_REASON` / `z.literal(BIB_TAKEN_REASON)` | PASS |
| A06 | Goal | `unique-violation` leaves `@borso/shared` once only one app imports it | apps/pragma/api/src/helpers/persistence/unique-violation.core.ts; packages/shared/package.json | The `"./persistence/database/unique-violation"` export is removed. The only importers are pragma's `songs.service.ts` and `concert-registrations.service.ts`. `check-shared-package-admission.ts` prints `every module of packages/shared is imported by 2 apps or more`. | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04 (band-link and transition-comment rules removed) | `9f1490f44` apps/pragma/api/src/band-links/INVARIANTS.md:9-13, apps/pragma/api/src/transitions/INVARIANTS.md:9-10, apps/pragma/VOCABULARY.md (two `Invariants:` lines) | PASS. `The server keeps a link only with an https address…` is held by `refuses an address that is not https and keeps nothing` (band-links.controller.test.ts:131, `expect(await listBandLinks(band)).toEqual([])`). `A create sent twice keeps one link.` is held by `answers the same link when a create is retried with the same id` (line 119, `expect(await testDatabase().select().from(bandLinkTable)).toHaveLength(1)`). `An assistant reads the comments of a setlist, and never writes one.` is held by setlists-tools.controller.test.ts:211. That test now calls `update_setlist_entry` with `transitionComment: 'Written by the assistant'` and reads `transitionCommentTable` back (`toEqual(['Straight in, no count', 'The other way round'])`). All three ran green in C07. `check-vocabulary-paths.sh` exit 0. |
| R02 | A08 / D05 (talos todo-pair rule cited a schema test) | `9f1490f44` apps/talos/api/src/todos/INVARIANTS.md:13; agent.controller.test.ts:317 | PASS. `refuses a todo.add extra pair holding a separator and stores no todo` posts `extra: [['pret_recap', 'a \| b']]` and reads the store back with `expect(await getJson('/api/agent/export')).toMatchObject({ tables: { memory_todo: [] } })` (line 329). Green in C06. |
| R03 | A10 (banana-rush push duty not written) | `9f1490f44` apps/banana-rush/api/src/realtime/INVARIANTS.md:9-11, plus the `Invariants:` line in VOCABULARY.md | PASS. `Every write pushes the game it answers to every phone connected to that game.` is held by `pushes the game a write answers to every phone connected to that game` (games.controller.test.ts:698). It asserts the receivers `toEqual(['phone-1', 'phone-2'])` (line 723), so a phone of another game gets nothing. It asserts each message `toEqual({ kind: 'game', game: stored })` against `readGameView` (line 730). Green in C04. |
| R04 | B11 / E02 (bib held by a unique index) | `9f1490f44`, `9b299aed1` runner.schema.ts:21-29; runner.repository.ts:20-29; migration 0004 | PASS. The unique index is gone from the schema, the snapshot and the migration. The primary key of `runner_bib_claims` now holds the rule, in the shape of the blueprint `schema-dsql-constraints` the file follows. See E01. |
| R05 | E05 (pragma Spotify clear decided from an earlier read) | `9f1490f44` songs.repository.ts:234-246; songs.controller.test.ts:321 | PASS. The clear is one `CASE` inside the `UPDATE`, which reads the row it writes. The race test is seen red on the reviewed-SHA code (D02). |
| R06 | E04 (non-blocking, dismissed in `b4eb43ae5`) | `b4eb43ae5` commit message | PASS. The reason claims that only test seeds call `createCredentialForMember`. `grep -rn createCredentialForMember apps/pragma` finds `__test/test-seed.service.ts:143` and `test/auth-utils.ts:53`. It also finds a third caller the message does not name, `scripts/task-metrics/audit-seed.setup.ts:491`, a local metrics script and not a production route. The test-seed router mounts only when `ALLOW_TEST_SEED=1` (app.ts:126-129). `cdk/test/stack.test.ts:291` asserts that no deployed Lambda carries that flag. The claim holds. |
| R07 | A09 (non-blocking, skull-king socket rule cited a router test) | `9f1490f44` apps/skull-king/api/src/realtime/INVARIANTS.md:11 | PASS. `ignores a command a phone sends on the socket, and leaves the stored game as it was` (games.controller.test.ts:762) sends a bid through `answerSocketEvent`. It asserts `expect(after).toEqual({ ...before, readAt: after.readAt })` (line 778) and `expect(delivered).toEqual([])`. |
| R08 | B07 (non-blocking, `'bib-taken'` spelled twice) | `9f1490f44` domain/runner-limits.core.ts:6 | PASS. The new constant leaves a surviving mutant, which is graded separately in C10. |
| R09 | B08 (non-blocking, `isPreviousRead`) | `9f1490f44` songs.service.ts:185 | PASS. `const previous = input.defaultLineup === undefined ? null : await findSongById(id);` |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <33 .ts files changed since 0bc36eb>` | no output, exit 0 | PASS |
| B02 | No `any`; assertions limited to `as const` / `as unknown`; `useEffect`; checked index access | `grep -nP '\bany\b\|\bas [A-Z{\[]\|useEffect\(\|\[0\]'` on added lines | none found | PASS |
| B03 | Names carry intent; magic strings are named | read the changed sources in full | `BIB_TAKEN_REASON`, `didClaimBib`, `claimBibUnlessTaken`, `spotifyTrackOfTheStoredDeezerTrack`. The test's Spotify id is named `spotifyTrackOfNewDeezerTrack`. | PASS |
| B04 | Standards checklist (04, 11): "a multi-table write is wrapped in one transaction owned by the service" | read runner.service.ts in full | `createRunner` and `seedRunner` open `runInOneTransaction` in the service and pass the executor to both inserts (lines 56, 120). `clearEditionRoster` deletes the runners and the claims through the caller's executor (edition.service.ts:214). | PASS |
| B05 | Standards checklist (04): "a repository returns rows, arrays and counts rather than a shape it derived" | read runner.repository.ts and songs.repository.ts | `didClaimBib` returns `written.length > 0`, the same shape as the `didInsertRunner` beside it and as the blueprint `repository-write-refused-by-the-primary-key` it claims. `spotifyTrackOfTheStoredDeezerTrack` builds a `SET` fragment, which is persistence, not projection. | PASS |
| B06 | Standards checklist (01): "a rule in an `INVARIANTS.md` is still true" and "each test named under a rule asserts that rule" | read the 6 changed INVARIANTS.md files in full and each test they cite | Every cited test asserts its rule on stored data (R01-R03, R07, D01, D02). | PASS |
| B07 | Standards checklist (01): "a comment documents something the code cannot say" | read migration 0004 | `A runner created without a bib writes no claim, so any number of runners may still carry none.` The comment and the production backfill date both say why. | PASS |
| B08 | Repository gates | `scripts/check-vocabulary-paths.sh`, `scripts/check-migration-sql-dsql-compat.sh`, `scripts/check-named-paths-exist.sh`, `scripts/quality/check-shared-package-admission.ts` | 0, 0, 0, and the pass message | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 0bc36eb52808f1059cf46ef70c74bbc45615d670 --coverage --reporter=verbose` | 0: 10 files, 95 tests (incl. `domain/runner-limits.core.test.ts`, `api/src/runner/runner.schema.test.ts`, `site/src/components/organisms/admin-errors.core.test.ts`) | PASS |
| C02 | @borso-app/pragma | core, same flags | 0: 8 files, 111 tests (incl. `api/src/helpers/persistence/unique-violation.core.test.ts`, `api/src/songs/song-identity.core.test.ts`) | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed 0bc36eb52808f1059cf46ef70c74bbc45615d670 --reporter=verbose` | 0: 22 files, 149 tests (incl. `runner.service.test.ts`, `edition.service.test.ts`, `runner.controller.test.ts`) | PASS |
| C04 | @borso-app/banana-rush | core `--changed` / `run test:e2e --changed`, same base | 0 (core selects no file) / 0: `games.controller.test.ts`, 45 tests | PASS |
| C05 | @borso-app/skull-king | core `--changed` / `run test:e2e --changed` | 0 (core selects no file) / 0: `games.controller.test.ts`, 42 tests | PASS |
| C06 | @borso-app/talos | core `--changed` / `run test:e2e --changed` | 0 (core selects no file) / 0: `agent.controller.test.ts`, 37 tests | PASS |
| C07 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 0bc36eb52808f1059cf46ef70c74bbc45615d670 --reporter=verbose` (projects `back-e2e` and `back-e2e-assistants`) | 0: 54 files, 582 tests (incl. `songs.controller.test.ts`, `band-links.controller.test.ts`, `setlists-tools.controller.test.ts`) | PASS |
| C08 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 0bc36eb52808f1059cf46ef70c74bbc45615d670 --reporter=verbose` | 0: 6 files, 65 tests | PASS |
| C09 | gated files outside last-loop-lepin | `scripts/mutate-changed.sh 0bc36eb52808f1059cf46ef70c74bbc45615d670 apps/pragma packages/shared apps/talos apps/skull-king apps/banana-rush` | 0: one run, pragma 2 files, 39 killed, 0 survived | PASS |
| C10 | gated files, last-loop-lepin | `scripts/mutate-changed.sh 0bc36eb52808f1059cf46ef70c74bbc45615d670 apps/last-loop-lepin` | 1: `[Survived] StringLiteral domain/runner-limits.core.ts:6:33` / `-   export const BIB_TAKEN_REASON = 'bib-taken';` / `+   export const BIB_TAKEN_REASON = "";` / `Final mutation score 98.75 under breaking threshold 100`. `admin-errors.core.ts`: 79 killed. The constant was added by `9f1490f44`. CI runs the same script on the pull request, so it fails there too. | FAIL (blocking) |
| C11 | `*.utils.ts` siblings | `git ls-files '<ws>/*.utils.ts'` with a sibling-test check over the six touched workspaces | none missing | PASS |

## D. Test coverage of spec

This round has rows only for the use cases whose covering test changed since round 1.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 7: two runners of one edition never share a bib when created at once | `it('createRunner answers RunnerBibTakenError to the second of two simultaneous creates of one bib'` at apps/last-loop-lepin/api/src/runner/runner.service.test.ts:80. It now holds `'runner_bib_claims'` (line 88). Assertions: `expect(refusals[0]).toBeInstanceOf(RunnerBibTakenError)` (97) and `expect(await listRunners('lepin-2026')).toHaveLength(1)` (98). Probe: with `claimBibUnlessTaken` made to return before claiming, the test failed (`× … 10060ms`). | PASS |
| D02 | Behaviour 7: a pragma save that changes the Deezer track never keeps the old Spotify track, even when two saves race | `it('never pairs the old Deezer track with the Spotify track of the new one when two saves race'` at apps/pragma/api/src/songs/songs.controller.test.ts:321. Assertion: `expect(stored).not.toContainEqual({ deezer: '67238735', spotify: spotifyTrackOfNewDeezerTrack })` (364). Probe: with `songs.service.ts`, `songs.repository.ts` and `song-identity.core.ts` taken from `0bc36eb`, the test failed with `AssertionError: expected [ { deezer: '67238735', …(1) } ] to not deep equally contain { deezer: '67238735', …(1) }`. | PASS |
| D03 | Behaviour 7: a removed setup edition frees its bibs | `it('removeSetupEdition takes the roster and its bibs with it, so the slug comes back empty'` at apps/last-loop-lepin/api/src/edition/edition.service.test.ts:173. Assertion: `expect((await listRunners('lepin-svc-cascade')).map((runner) => runner.bib)).toEqual([7])` | PASS |
| D04 | Behaviours 5 and 6: cited tests read the stored data back | R01, R02, R03, R07 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createRunner` / `seedRunner` → `didClaimBib` (apps/last-loop-lepin/api/src/runner/runner.repository.ts:20-29) | Check-then-write | Held by the primary key `(edition_slug, bib)` of `runner_bib_claims`. The claim is `.onConflictDoNothing()` inside the runner's transaction. Losing it throws `RunnerBibTakenError` and rolls the runner back. On DSQL a concurrent commit aborts with `40001`, which `retryingConflictAbortsOf` retries (database/client.ts:83), and the retry then loses the claim. Concurrent test D01, seen red without the claim. | PASS |
| E02 | `createRunner` → `didInsertRunner`, slug (runner.repository.ts:8-16) | Check-then-write | Same mechanism as before, now inside the transaction. Held by the primary key `(edition_slug, slug)`. Concurrent test at runner.service.test.ts:62. | PASS |
| E03 | `deleteAllEditionRunners` (runner.repository.ts:47-55) | Multi-table write | Runners and claims are deleted through the caller's executor inside `removeSetupEdition`'s transaction (edition.service.ts:214). D03 reads the freed bib back. | PASS |
| E04 | `patchSong` → `updateSong` (apps/pragma/api/src/songs/songs.repository.ts:234-249) | Check-then-write | The clear is decided by `CASE WHEN deezer_track_id IS DISTINCT FROM $new` inside the single `UPDATE … WHERE id`, which reads the row it writes. Concurrent test D02, seen red on the earlier code. | PASS |
| E05 | Per-process state | `grep -nE '^\+(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^\+let '` on added api lines | no match | PASS |

## Blocking findings

- C10: `scripts/mutate-changed.sh 0bc36eb… apps/last-loop-lepin` exits 1. The mutant `BIB_TAKEN_REASON = ""` in `apps/last-loop-lepin/domain/runner-limits.core.ts:6` survives, so the pull request's mutation gate fails.

## Non-blocking findings

- None new in round 2.

## Notes

- C10: the survivor's mechanism was not probed. `runner-limits.core.test.ts:17` asserts `expect(BIB_TAKEN_REASON).toBe('bib-taken')`, and Stryker still reports the mutant as survived after running every test. `stryker.shared.js:55` sets `ignoreStatic: true`, and `admin-errors.core.ts:59` reads the constant at module load. Is the mutant counted as covered while the module keeps its first-loaded value? The gate fails either way.
- Migration `0004_one_bib_per_edition` was rewritten in place with a new `when` in `_journal.json`. Production never ran it, since it is new on this branch. Did a preview database run the first version? If so, that database keeps `runners_edition_slug_bib_unique` beside the new claim table. That is harmless on a preview.
- Banana-rush's push rule is held by a test of one write (`joinTheGame`), while the rule names every write. Round 1 read every game write in games.service.ts and rematch.service.ts calling `publishGame`. Skull-king's matching rule is also held by one test. Should each kind of write get its own case?
- HEAD moved to `f920827a1` during the review (see preamble). That commit is outside this round.

## Verdict: FAIL
