# Technical validation — One generic shared package, admitted by two importing apps

- Spec: ADR-2026-11-29T1315 ([`../../../../adr/2026-11-29T1315-shared-package.md`](../../../../adr/2026-11-29T1315-shared-package.md))
- Plan: absent (`docs/features/meta/shared-package/plan/plan.md` does not exist)
- Branch: claude/shared-package
- Base: 44b40bf3c8717cc3d2286b85630569b97b28f340
- Run at: 2026-11-29T14:35:03Z
- Round: 2
- Reviewed: 34edc2e37fd373ad6f486167c9ce343221b69bd1
- Touched workspaces: @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/last-loop-lepin, repository root (scripts/, .husky/)

Spec: ADR-2026-11-29T1315. Round 2 reads `git diff 8a617128e7d98d97930fee84a6bf142d21c9451b..HEAD`. One merge commit sits in that range (34edc2e37). It merges `origin/main` and brings e286f7aed (`docs: lessons from PR #430`). That commit is not this branch's work. The merge has no conflict resolution (`git show --cc 34edc2e37` prints no hunk). The branch's own files come from `git log --first-parent --no-merges --name-only 8a617128e..HEAD`, which lists one commit, c9bded45a. No commit message after the reviewed SHA dismisses a round-1 finding. c9bded45a says it fixes all six blocking findings and the four non-blocking ones. The fix carries no new scope, so categories A and D get no new rows. 0 use cases routed to /visual-validation; out of scope for this report. `git rev-parse HEAD` still printed the reviewed SHA when the tests and probes ran. I planted each probe in the working tree, restored it from a copy, and checked `git status --short` was empty afterwards.

## A. Correctness vs spec

No new rows. The round-2 diff adds no ADR claim and changes no file that a round-1 A row cited, except `scripts/quality/check-shared-package-admission.ts`. A04 still holds there. `pnpm exec tsx scripts/quality/check-shared-package-admission.ts` printed `every module of packages/shared is imported by 2 apps or more`, exit 0.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E03: a rematch that draws the finished game's own code answers the new lobby and is never announced | `c9bded45a` apps/banana-rush/api/src/games/rematch.service.ts:31,63: `if (joinCode === game.joinCode) return null;` and `const announced = await findGameById(game.id);`. Test `announces a rematch that drew the finished game code to the finished table` (games.controller.test.ts:623) asserts `expect(announced.rematchJoinCode).not.toBe(host.game.joinCode);` (:632) and `expect(guestSeat.game.joinCode).toBe(announced.rematchJoinCode);` (:634). Probe: with line 31 deleted the test fails, `expected 'AAAA' not to be 'AAAA'`. It also passes when its `describe` runs alone (4 passed) | PASS |
| R02 | E05: no concurrent test sees "a game starts once" refuse | `c9bded45a` games.controller.test.ts:249 `starts the game once when the host taps start twice at the same instant`. It runs two starts under `runWithWritesToTableHeld('game', 2, …)` with `Promise.all`, and asserts `toEqual([200, 409])` (:265) and the `not-in-lobby` error. Probe: with the `eq(gameTable.status, 'lobby')` condition removed from `startGameInLobby` (games.repository.ts:171), the test fails, `expected [ 200, 200 ] to deeply equal [ 200, 409 ]` | PASS |
| R03 | E09: `createEdition`'s primary-key claim has no concurrent test | `c9bded45a` apps/last-loop-lepin/api/src/edition/edition.service.test.ts:62 `createEdition answers EditionAlreadyExistsError to the second of two simultaneous creates`. It runs two creates under `runWithWritesToTableHeld('editions', 2, …)` with `Promise.allSettled`, and asserts `expect(refusals).toHaveLength(1);` (:78) and `expect(refusals[0]).toBeInstanceOf(EditionAlreadyExistsError);` (:79). Probe: with `.onConflictDoNothing()` removed from `didInsertEdition` (edition.repository.ts:52), the test fails, `expected Error: Failed query: insert into "edition… to be an instance of EditionAlreadyExistsError`. The test asserts no row count. `slug` is the table's primary key, so a second row cannot exist | PASS |
| R04 | D03: the "outside their tests" filter sits in a script no test runs | `c9bded45a` scripts/quality/shared-package-admission.core.ts:37 `.filter(({ path }) => !isTestFile(path))`, moved from the untested script. Test `refuses a module whose second app imports it only from a test file` (shared-package-admission.core.test.ts:104) asserts `).toStrictEqual([{ specifier: STORAGE, importingApps: ['talos'] }]);` (:114). Probe: with line 37 deleted, that test fails. Mutation on the file scores 100.00 (C05) | PASS |
| R05 | D09: the `check-app-registration.sh` client rule has no test | `c9bded45a` scripts/check-app-registration.test.ts:53 `refuses a client that hands Drizzle its connection directly`, asserting `expect(runGate({ [CLIENT_PATH]: BARE_CLIENT })).toBe(1);` (:54), plus :57 for two `drizzle(` calls of which one skips the retry. Probe: round 1's failing case, `grep -vq` changed to `grep -q` at check-app-registration.sh:77, fails 2 of the 4 tests | PASS |
| R06 | D10: `scripts/deploy/apps-importing-shared.sh` has no test | `c9bded45a` scripts/deploy/apps-importing-shared.test.ts:39 `names every app whose manifest depends on the shared package when it changed`, asserting `toStrictEqual(['pragma', 'talos'])` over a `dependencies` manifest and a `devDependencies` one, and :46 for a change set without `shared`. Probe: round 1's failing case, the `jq -e '.dependencies["@borso/shared"] // …'` filter replaced with `.nothing`, fails the first test | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 11 changed `.ts` files of c9bded45a | exit 0, no output | PASS |
| B02 | knip clean | `pnpm knip` | exit 0, configuration hints only | PASS |
| B03 | No abbreviations / 1-letter locals | read in full | none found. The new names are `findGameById`, `DEFAULT_SIDE`, `DEFAULT_BOARD_STYLE`, `sourceIn`, `runGate`, `appsImportingShared` | PASS |
| B04 | Magic numbers and strings are named constants (round-1 B04) | read in full | apps/borsouvertures/site/src/state/persistedState.utils.ts:12-15 names `DEFAULT_SIDE`, `DEFAULT_BOARD_STYLE`, `IS_EVALUATION_BAR_SHOWN_BY_DEFAULT` and `IS_MOVE_SOUND_ON_BY_DEFAULT`, used at :21-28. The test exit codes `0`/`1` in check-app-registration.test.ts are the shell gate's own contract | PASS |
| B05 | Type assertions limited, no `any` | `grep -nP '\bany\b'` and `grep '\bas [A-Za-z{]'` on the changed files | none. `error instanceof Error && 'status' in error && typeof error.status === 'number'` narrows with no cast (check-app-registration.test.ts:35) | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | `return rows[0] ?? null;` (games.repository.ts:42). `refusals[0]` is only passed to `toBeInstanceOf` in a test | PASS |
| B07 | `useEffect` is a smell | `git diff 8a617128e..c9bded45a \| grep -nE '^\+.*\buseEffect\('` | none added | PASS |
| B08 | Standards checklist (01): a comment documents something the code cannot say (round-1 B08) | read in full | apps/borsouvertures/site/src/i18n/locale-storage.utils.ts:9 now names `@borso/shared/persistence/browser/browser-storage`, the module that exports `deviceStorage` | PASS |
| B09 | Standards checklist (01): an invariant promising behaviour carries a `Held by:` line (round-1 B09) | read in full | apps/banana-rush/api/src/games/INVARIANTS.md:23 `Held by: … › starts the game once when the host taps start twice at the same instant`, a test that exists (games.controller.test.ts:249). The new rematch-code rule carries `Held by: … › announces a rematch that drew the finished game code to the finished table`, which also exists (:623) | PASS |
| B10 | Standards checklist (01): a `find…` returns `null` rather than a sentinel | read in full | `export async function findGameById(gameId: string): Promise<GameRow \| null>` (games.repository.ts:39) | PASS |
| B11 | Standards checklist (04): a repository returns rows | read in full | `findGameById` returns `rows[0] ?? null`, a row | PASS |
| B12 | Standards checklist (14): "a new check on the commit answers *Earning the run*" (round-1 B15) | read in full, and measured | .husky/pre-commit:236-238 writes both numbers in a comment. I re-ran the new scope over the base's last 100 non-merge commits and it matched 0. The comment says 1, which counts this branch's own commit | PASS |
| B13 | Standards checklist (14): "a new check in `.husky/pre-commit` declares a scope naming everything it reads" | read in full, and probed | The new scope at .husky/pre-commit:239-240 is the manifest, the gate's scripts, or `git diff --cached --name-only -G'@borso/shared' -- apps`. `-G` matches changed lines only. The gate also reads each file's path, through `isTestFile`, and each file's app folder. Failing case, run in a scratch repository: `git mv apps/talos/storage.adapter.ts apps/talos/storage.adapter.test.ts` on a file importing `@borso/shared/…` stages `R100`, and the `-G` command prints nothing. So a commit that renames the second importer into a test file, or moves it into the first importer's app, skips the check on the commit. CI's whole-tree run at ci.yml:198 still refuses it. Introduced: this branch; Fix size: one line (add `^R` to the `is_in_scope` pattern for `apps/`) | FAIL (non-blocking) |
| B14 | Standards checklist (10): a test name states the behaviour and the condition | read in full | for example `refuses a client where one of two Drizzle calls skips the retry` (check-app-registration.test.ts:57) and `names no app when the shared package did not change` (apps-importing-shared.test.ts:46) | PASS |
| B15 | Standards checklist (03): untrusted input parsed with Zod | read in full | no new untrusted input. The manifest still goes through `manifestSchema.parse` | PASS |
| B16 | Every `*.utils.ts` in the touched workspaces has a sibling test | sibling check on `persistedState.utils.ts` and `locale-storage.utils.ts` | `persistedState.utils.test.ts` and `locale-storage.utils.test.ts` exist, and the second ran in C02 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/banana-rush | `pnpm --filter @borso-app/banana-rush run test:e2e --changed $(git rev-parse 8a617128e) --reporter=verbose` | 0. 3 files (`api/src/games/games.controller.test.ts`, `api/src/app.test.ts`, `api/src/main.websocket.test.ts`), 44 tests, including the two new ones. The core run with `--changed` selected no file (`No test files found`), because the round-2 diff touches no core-graph file of the app | PASS |
| C02 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed $(git rev-parse 8a617128e) --coverage --reporter=verbose` | 0. 15 files, 91 tests, including `site/src/i18n/locale-storage.utils.test.ts`; coverage 100%. The e2e run selected no file, because no API file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:e2e --changed $(git rev-parse 8a617128e) --reporter=verbose` | 0. 1 file (`api/src/edition/edition.service.test.ts`), 10 tests. The core run selected no file, as in C01 | PASS |
| C04 | repository root | `pnpm exec vitest run --changed $(git rev-parse 8a617128e) --reporter=verbose` | 0. 11 files, 235 tests, including `scripts/check-app-registration.test.ts` (4), `scripts/deploy/apps-importing-shared.test.ts` (2) and `scripts/quality/shared-package-admission.core.test.ts` (12). The other 8 files come from the merged main commit | PASS |
| C05 | gated files | `scripts/mutate-changed.sh $(git rev-parse 8a617128e)` | 0. `[mutate-changed] every changed gated file passed mutation (2 run(s))`, borsouvertures (2 files) and tooling (6 files), each at `Final mutation score of 100.00` | PASS |
| C06 | typecheck and gates | `pnpm --filter <banana-rush, borsouvertures, last-loop-lepin> run typecheck`; `pnpm exec tsc -p tsconfig.json --noEmit`; `check-shared-package-admission.ts`; `scripts/check-app-registration.sh` | all 0 | PASS |

## D. Test coverage of spec

No new rows. The round-2 diff adds no ADR claim. The three round-1 D failures are re-checked as R04, R05 and R06.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `startRematch` → `seatRematch` → `startRematchUnlessAnnounced` (rematch.service.ts:30-50) | Check-then-write: the new skip of the finished game's code | `if (joinCode === game.joinCode) return null;` compares a drawn code with the finished game row the request read. No other request can change the finished game's `joinCode`, so the comparison holds no race. The one-rematch rule stays held by the conditional `UPDATE … WHERE rematch_join_code IS NULL RETURNING` (round-1 E02) | PASS |
| E02 | `startRematch` reads the announced game back (rematch.service.ts:63) | Read after write, by the key the write holds | `findGameById(game.id)` reads by the id the conditional update wrote, so the reload cannot name another game. Test at games.controller.test.ts:623 (R01) | PASS |
| E03 | `startGameInLobby` (games.repository.ts:166-174) | Concurrent proof | Held by `.where(and(eq(gameTable.id, gameId), eq(gameTable.status, 'lobby')))` with `.returning()`. Concurrent test at games.controller.test.ts:249 (R02) | PASS |
| E04 | `createEdition` → `didInsertEdition` (edition.repository.ts:38-55) | Concurrent proof | Held by the `slug` primary key with `.onConflictDoNothing().returning(...)`. Concurrent test at edition.service.test.ts:62 (R03) | PASS |
| E05 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed API files | none. The `trees` arrays in the two new script tests are per-test scratch lists | PASS |

## Blocking findings

- none

## Non-blocking findings

- B13: a commit that renames an importer of `@borso/shared` into a test file, or into another app's folder, changes no line, so the new pre-commit scope skips the admission check. CI still refuses it.

## Notes

- There is still no plan, so files come from the diff. Round 1 graded that once (A00), and this round adds no row for it.
- The new banana-rush INVARIANTS rule says "The phones at the finished table still reach that game by its code to claim their new seats". `didCommitRound` releases that code, so a game created later can draw it. `claimRematchSeat` then loads the newer game by the code and answers `no-rematch`. This path was in round 1's scope (E06). Should a finished game keep its code claimed until its rematch is announced, or is that refusal accepted?
- `scripts/test-file.core.ts` now decides which importers count, and the new pre-commit scope does not include it. A change there that reclassifies a file runs the check only in CI. Is that acceptable?
- The kaizen line from this run went into `docs/kaizen/claude/shared-package.md`, a file outside `report_path`, as the validator procedure asks.

## Verdict: PASS
