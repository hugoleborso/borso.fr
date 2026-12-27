# Technical validation — Friction inventory of PR #603

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-603
- Base: 4ce80aefed607684ed016370f6290a7b5d9bd8c3
- Run at: 2026-12-26T23:58:30Z
- Round: 2
- Reviewed: 502af9691bbdd5de9b9c29004931d73b3f12a090
- Touched workspaces: @borso/shared, @borso-app/pragma, @borso-app/talos, @borso-app/archipel (through the shared hook), @borso-app/mois-des-darons (one comment)

This round reads only what changed since `b5a453721c94c34bd2e1747a18953d830ebe248f`, the commit of [round 1](./technical-validation-2026-12-26-2316.md), where the other rows stand. The last commit merges `origin/main`. Its own changes were read with `git show --remerge-diff`, and what `main` brought is out of scope. The fixes carry new scope, the wait before midnight (row 24) and the two lines of the undo offer (row 25), so A, D and E cover those too. 1 use case routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 24, dantotsu | The database tests of Pragma and Talos wait 30 s when midnight in Paris is less than 30 s away | packages/shared/build/clear-of-midnight.setup.js:10; apps/pragma/vitest.config.ts:26; apps/talos/vitest.config.ts:54 | `if (isMidnightNear) await sleep(LONGEST_TEST_MS);` and `setupFiles: ['@borso/shared/build/clear-of-midnight']`. Both suites set `hookTimeout: 60_000`, so the wait fits. Pragma's two database projects share `databaseSuite` | PASS |
| A02 | Row 25 | The undo offer has two lines at most | apps/pragma/site/src/components/molecules/UndoSnackbar.tsx:20 | `<span title={message} className="line-clamp-2 min-w-0 flex-auto break-words">` | PASS |
| A03 | Row 26 | The sentence says which fields | docs/features/meta/lessons-from-pr-603/inventory.md, *What a member can check*, item 1 | "Each field of Pragma that asks a server for songs or places, and the search of Talos" | PASS |
| A04 | Row 27 | The tests of five fields of Pragma and of Talos now fail without the wait, and the seventh field is the sheet nobody opens | the six tests of D01 to D06 | Probed field by field, see category D. `SongSearch` already had its test | PASS |
| A05 | Row 28 | The dantotsu and the standard name the repeating step | docs/standards/07-state-and-effects.md:110; docs/dantotsus/the-timer-that-outlived-its-screen.md:94 | "A step that repeats, such as a slider that plays, is a `setInterval` its element clears when it leaves" | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D01, blocking: no test held that the Talos search waits | `502af9691` apps/talos/site/src/components/organisms/BrainSearch.test.tsx:29. With `settleNow` in place of `settleLater`, it fails with `expected [ 'sema', 'semaine' ] to deeply equal [ 'semaine' ]` | PASS |
| R02 | A03: the dantotsu said no timer left sets React state | `502af9691` docs/dantotsus/the-timer-that-outlived-its-screen.md:94 names `slider-play.hook.ts`, "held by a test", which is slider-play.hook.test.tsx:100, `expect(vi.getTimerCount()).toBe(0)` | PASS |
| R03 | B03: the standard and the blueprint forbade that hook | `502af9691` docs/standards/07-state-and-effects.md:110, and draft-saving.hook.ts:19, "or for a step that repeats" | PASS |
| R04 | D02: six fields of Pragma had no test that they wait | `502af9691` adds a test or an assertion for five, D02 to D06 below | PASS |
| R05 | D02, the sixth field, dismissed: no member can open `RegistrationFollowUpSheet` | The reason holds. `const IS_FOLLOW_UP_ASKED = false;` at ConcertSignUpCard.tsx:41, the only place that renders the sheet, and its other `setIsFollowUpOpen` call passes `false` (:168) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 14 changed source, test and configuration files>` | exit 0, no output | PASS |
| B02 | No type assertion, no `any` | `grep -nwE "any\|as [A-Z]..."` on the same files | only `expect.any(String)`, older than this branch | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `UndoSnackbar.tsx`, `settled-value.hook.ts`, `draft-saving.hook.ts` and `clear-of-midnight.setup.js` read in full | no finding | PASS |
| B04 | Types, dead code, shared package | `typecheck` of the five workspaces, `pnpm knip`, `check-shared-package-admission.ts` | exit 0 for each | PASS |

## C. Tests pass

`<reviewed-sha>` is b5a453721c94c34bd2e1747a18953d830ebe248f. The coverage table reads 0/0 in each run, because no gated file changed.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <reviewed-sha> --coverage --reporter=verbose` (settled-value.hook.test.ts, 2 tests) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose` (686 files, 7,238 tests: the changed configuration selects them all) | 0 | PASS |
| C03 | @borso-app/talos | same command (214 files, 1,889 tests) | 0 | PASS |
| C04 | @borso-app/archipel | same command (12 files, 321 tests) | 0 | PASS |
| C05 | @borso-app/mois-des-darons | same command (4 files, 64 tests) | 0 | PASS |
| C06 | pragma, talos | e2e. No `api/` or `domain/` file changed, but the configuration of the suite did, so one file of each ran with the new setup: `vitest run --project back-e2e concert-registrations.controller` and `... pages.controller` (5 tests) | 0 | PASS |
| C07 | touched workspaces | Each `*.utils.ts` has a sibling test | none missing | PASS |
| C08 | pnpm-lock.yaml | Changed since round 1 | no | PASS |

## D. Test coverage of spec

Each probe of D01 to D06 replaced `settleLater` with `settleNow` in one field, ran its test, and put the file back.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The search of Talos starts once the typing has stopped | `it('asks once, for the whole text, when the typing stops')` at BrainSearch.test.tsx:29, `expect(listSearches()).toEqual(['semaine'])` (:44). Red on the probe | PASS |
| D02 | 1. Add a song, title | `it('asks once, for the whole title, when the typing stops')` at AddSongPage.test.tsx:188, `toEqual(['?q=get+lucky'])` (:194). Red on the probe | PASS |
| D03 | 1. New bar, place | `it('asks once, for the whole text, when the typing stops')` at BarPlaceSearch.test.tsx:26, `toEqual(['?query=Le+Truskel'])` (:32). Red on the probe | PASS |
| D04 | 1. New inspiration, title | `it('asks once, for the whole title, when the typing stops')` at InspirationForm.test.tsx:134, `toEqual(['?q=Call+me'])` (:139). Red on the probe | PASS |
| D05 | 1. Add songs to a setlist | `it('searches the music service for a typed title once the typing pauses')` in SetlistSongPicker.test.tsx, `toHaveBeenLastCalledWith('')` (:295) before the pause. Red on the probe | PASS |
| D06 | 1. Audience, another song | `it('asks once, for the whole text, when the typing stops')` at SuggestSongField.test.tsx:89, `toHaveLength(1)` (:93). Red on the probe, with 8 requests | PASS |
| D07 | 5. The undo offer keeps to two lines | layout | routed to /visual-validation |
| D08 | Row 24: no database test runs across midnight | **structural:** a test of the wait would last 30 s. `if (isMidnightNear) await sleep(LONGEST_TEST_MS);` at clear-of-midnight.setup.js:10. Probed with the clock of the test process set 10 s before midnight in Paris: a test that creates a concert, passes midnight and signs up gives `expected 422 to be 201` without the setup file, and passes with it after 30 s. The Talos suite waits too (30.4 s) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the fix write to a database or keep per-process state? | `git log --first-parent --name-only <reviewed-sha>..HEAD -- "*.service.ts" "*.repository.ts" "*.controller.ts" "apps/*/api" "apps/*/domain"` prints nothing, and `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the setup file and the hook finds nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The visual report on the branch, `visual-validation-2026-12-26-2316.md`, ends on FAIL for the undo offer. D07 needs a visual check after the fix, which is not in the diff.
- `BarPlaceSearch.test.tsx:27` answers `{ places: [] }`, and the API answers `{ hits }` (bars.controller.ts:31). The assertion reads the request, so it holds. Should the stub carry the real shape?
- The dantotsu calls 30 s "the longest a test may run there", and `agent-connection.test.ts:163` and `:173` of Talos allow 60 s. Neither was seen to read the day. Is the sentence meant for the suite's default?

## Verdict: PASS
