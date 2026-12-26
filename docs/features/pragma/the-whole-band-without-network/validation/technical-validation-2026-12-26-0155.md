# Technical validation — The whole band is on the phone, with or without network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pragma-offline-first
- Base: 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd
- Run at: 2026-12-26T02:08:55Z
- Round: 2
- Reviewed: 72dfd3904586b725cf2b8c189eb31af4a7f66223
- Touched workspaces: `@borso-app/pragma`

This round reads only `git diff af516d8f03358464d85a477b7d6f5e8bdf7fa979..HEAD`. Every other row stands in [round 1](./technical-validation-2026-12-26-0108.md), its UNVERIFIABLE A27 included. The driven part of 6 behaviours (3, 7, 8, 11, 13 and 14) stays routed to /visual-validation; out of scope for this report.

Paths are relative to `apps/pragma/`. "Red probe" means that I undid the fix, ran the named test, saw it fail, and restored the file. The probe files are deleted.

## A. Correctness vs spec

The fixes of A09 and A12 are under *Round-1 findings*. This row covers the API change they needed.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 9 | The vote route takes the changed field alone, and leaves the other as stored | api/src/setlists/setlists.schema.ts:161, voting.service.ts:108 | `.refine(({ status, targetSongCount }) => status !== undefined \|\| targetSongCount !== null)` and `updateVoteSettings(params.setlistId, { status: params.status, targetSongCount: params.targetSongCount ?? undefined })`. A body with a status and a `null` count, which earlier phones send, still keeps the stored count | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A09: a setlist the earlier copy lacks opens empty with no red line | `72dfd3904` site/src/lib/failure-notice.store.ts:121 `isHeld: isHeldForScreen(query.state.data, query)`, fed by `isPartMissing(kept, owners)` in site/src/lib/band/band-read.hook.ts:32. Probe inside one opening, offline: setlist A shows no red line, setlist B shows "The latest data could not be loaded", back on A it is gone, and the vote page of B shows it | PASS |
| R02 | A12: changing the number of songs reopens a vote closed meanwhile | `72dfd3904` site/src/lib/queries/setlist-change-requests.queries.ts:196 `json: { ...changes }` | PASS |
| R03 | D12: no test opens a part that a partly known list lacks | `72dfd3904` site/src/routes/band-without-network.test.tsx:332 `says that a setlist the earlier copy lacks could not be loaded`, `expect(listShownTexts().includes(readFailed)).toBe(isToldUnread)` at :341. Red probe: fails with `isHeld` as it was | PASS |
| R04 | B03 (non-blocking), dismissed: "the row types are derived from the API's answers (band-lists.setup.ts:267), so parsing rows would need 33 hand-written copies of them, which standard 03 bans too" | The claim holds. Line 267 is `export type BandRow<Name …> = (typeof BAND_LISTS)[Name] extends BandList<infer Row> ? Row : never`, inferred from the typed client. `BAND_LISTS` has 33 entries. No Zod schema of these rows exists in `domain/` or in the site's `lib/`, and no workspace installs `drizzle-zod`. Standard 03 names the Hono client as the source and bans a hand-written copy | PASS |
| R05 | B04 (non-blocking): `isNeverCreated` read under a `!` | `72dfd3904` site/src/lib/band/deleted-things.core.ts:33 `(presence === 'gone' \|\| isAnsweredGone) && wasCreated(thing, refusals)` | PASS |
| R06 | D28 (non-blocking): no test of the greyed Deezer search in an inspiration | `72dfd3904` site/src/needs-network.test.tsx:345, `greys Deezer alone in the form of an inspiration`. Red probe: fails with `isSearchCutOff = false` | PASS |
| R07 | E06 (non-blocking): two closes at once both pass | `72dfd3904` api/src/setlists/voting.service.ts:204, see E03 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` and `grep -nE '\bas '` over the changed files | no `any`; every assertion is `as const` | PASS |
| B03 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (01) | read in full, then probed | `- A member never passes their budget, even when two devices score at the same moment.` at api/src/setlists/INVARIANTS.md:66. **Failing case:** a member gives 3 points to each of two songs with a target of 2, then `PUT /vote-status` with `{ targetSongCount: 1 }`. Probe: `200 {"total":3,"spent":6,"remaining":-3}`. The rule the code and the named test hold is narrower: no score is accepted that passes the budget. Introduced: this branch, for the sentence. The behaviour is pre-existing; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: the other `reviewer` bullets | each changed source read against them | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed af516d8f03358464d85a477b7d6f5e8bdf7fa979 --coverage --reporter=verbose` (117 files, 1,490 tests, coverage 100%, `band-without-network`, `needs-network`, `band-read.hook` and `failure-notice.core` among them) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed af516d8f03358464d85a477b7d6f5e8bdf7fa979 --reporter=verbose` (65 files, 733 tests, `voting.controller` and `two-members` among them) | 0 | PASS |
| C03 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | 0 missing | PASS |

The lockfile did not move in this round, so no whole core run is due.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 7: the red line for data the phone does not hold, in a list known in part | See R03. The other half, `says nothing of a setlist the earlier copy holds`, passes in the same table | PASS |
| D02 | 9: one closes the vote, the other changes its number of songs, both hold | `keeps the vote one closed and the number of songs the other changed` test/two-members.test.ts:269: `toEqual(both)` at :296, with `both = { status: 'locked', targetSongCount: 10 }`. Red probe: fails when the request sends the status | PASS |
| D03 | 9: the API leaves a closed vote closed | `keeps a vote closed when only its number of songs changes afterwards` api/src/setlists/voting.controller.test.ts:317: `toMatchObject({ status: 'locked', targetSongCount: 10 })` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `setVoteStatus` → `updateVoteSettings` (api/src/setlists/voting.service.ts:108) | Check-then-write | One `UPDATE … WHERE id … RETURNING` that writes only the fields given. The read of the stored count before the write is gone | PASS |
| E02 | `scoreSong` (api/src/setlists/voting.service.ts:134) | Check-then-write | `const setlist = await claimSetlistWithin(executor, params.setlistId);` writes the setlist row before the votes are read, in the transaction that writes the score. Concurrent test: voting.controller.test.ts:133, `200, 409` and one vote of 3 points stored. Red probe: fails with a plain read | PASS |
| E03 | `closeVote` (api/src/setlists/voting.service.ts:197) | Check-then-write | The same claim before the status is judged. Concurrent test: voting.controller.test.ts:282, `200, 409` and the running order of the close that won. Red probe: `200, 200` with a plain read | PASS |
| E04 | Module state in the changed `api/` files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — The invariant "a member never passes their budget" is false once the number of songs is lowered. The code only refuses a score that would pass it.

## Notes

- Round 1's A27 stays open: the WebKit run is the CI job `pragma-band`, whose result I did not read, and an installed app on an iPhone is a gap the plan already names.
- Question on E02: every score now writes the setlist row, so two members scoring one setlist at the same moment conflict on Aurora DSQL, where they did not before. The database wrapper runs the whole transaction again after 100, 200, 400 then 800 ms. Is that enough when the whole band scores at once? Not measured, and the local Postgres waits on the lock instead.

## Verdict: PASS
