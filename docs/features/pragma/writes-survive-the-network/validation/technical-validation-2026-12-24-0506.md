# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: e5bd169d027505a80d80bc42613b57b5daed3969
- Run at: 2026-12-24T05:30:34Z
- Round: 1
- Reviewed: 713d9794c2b8ad0c237fe279febe60a282e4fafe
- Touched workspaces: `@borso-app/pragma`, its site only

The previous report is a round 2, so this is round 1 on the revision made since. The other rows of the spec stand in the earlier reports and are left out. A merge of `main` sits above the base, so the feature's files come from the one first-parent commit, `423a29354`. The merge had no conflict resolution (`git show --remerge-diff` prints no file).

2 use cases routed to /visual-validation; out of scope for this report. They are the notice drawn above a sheet of the full-screen stage with a cross that works, and the opened details that cover the page without resizing the sheet.

Most of this commit serves two other specs, `screens-fit` (screen heights, the 320 px layouts, the second touch of its behaviour 49) and `december-quality-pass`. This spec names none of it. Those files are read here for categories B, C and E, and only their deterministic parts get a D row. `S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the tests run, and the file restored. No probe file is left.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 14, and R06 of the 0316 report | The copy follows the band: a song deleted while the list is being read leaves no page behind it | S/lib/queries/songs.queries.ts:48 | `signal.throwIfAborted();` before the loop that writes each detail. Measured with the real `SketchPage`, `SongDetailPage`, `useDeleteSong` and `waitForKeptChanges`, a stubbed `fetch`: after the late list answer, "Open the song" shows "no longer in the catalog". Without the line, the same steps open "Naima", with Edit and "Record a take" | PASS |
| A02 | 13 | Reading the signal does not stop the read-ahead when a screen closes | S/lib/queries/offline-reading.queries.ts:34 | `{ ...songsListQueryOptions(), ...READ_AHEAD }`. query-core cancels a read whose signal was used once its last observer leaves (`query.ts:646`). The read-ahead is an observer of its own while the member is signed in, so a closing screen is not the last one. Read, not measured | PASS |
| A03 | 8 | "it is said at once, over an open sheet too": in the full-screen stage, the notice keeps its room inside the stage | S/components/organisms/FailureNotice.tsx:34 | `className: 'relative z-55 shrink-0', keepRoom: reserveRoomForSceneNotice`. The stage's sheets are portaled in the same `<dialog>` (S/components/atoms/SceneStage.tsx) and pad by `var(--failure-notice-height,0px)` (S/components/molecules/Sheet.tsx:33) at `z-50`. The drawing is routed | PASS |

## Round-1 findings (round 2 only)

Not a round 2. The one blocking finding of the 0316 report, R06, is row A01.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 23 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | every match is prose in a comment or a test title | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | The changed sources checked against the `reviewer` bullets, on the changed lines and the code around them. `ConcertTicket`, `TaskForm` and the route pages were read through their diff only, not in full | no finding. The page heights move from `dvh` to a token built on `svh`, as `08-styling.md` asks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed e5bd169d027505a80d80bc42613b57b5daed3969 --coverage --reporter=verbose` | 0, 78 files, 876 tests, coverage 100%. The six changed test files are in the run | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh e5bd169d027505a80d80bc42613b57b5daed3969 apps/pragma` | Stryker exits 1 on the 3 changed gated files: 78 mutants, 76 killed, **2 survived**, score 97.44 under the threshold of 100. Both are at S/lib/page-header-room.adapter.ts:14, `if (element === null \|\| !holder) return undefined;`. They are `element === null && !holder` and `false \|\| !holder`. A null element already gives an undefined `holder`, so the first half changes nothing at run time and no test can kill it. CI fails on it. Introduced: this branch. Fix size: one line, a shape where the null check is not redundant | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14: a song deleted during a list read leaves no detail on the phone | "useDeleteSong leaves no detail of the song when a list read before the deletion answers after it", S/lib/queries/songs.queries.test.tsx:188, `expect(queryClient.getQueryData(songKeys.byId('song-a'))).toBeUndefined();` at line 204. Red probe: it fails without `throwIfAborted` | PASS |
| D02 | 8: the room of a notice told in a scene is kept inside that scene | "keeps the room of a notice told in a scene inside that scene, so its sheets open under it", S/lib/page-header-room.adapter.test.ts:75, ``expect(scene.style.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe(`${HEADER_HEIGHT}px`)`` | PASS |
| D03 | 8: the notice of a scene uses that room, and stands above the sheets of the scene | None. Red probes on S/components/organisms/FailureNotice.tsx:34: with `relative z-55` removed, then with `keepRoom: reserveRoomForFailureNotice`, all 2,382 tests under `components` and `routes` pass. **Failing case:** without `z-55`, a refusal said in the full-screen stage goes back under the sheet's dark layer, and a press on its cross closes the sheet, which is D15 of the visual report of 03:16. The page notice has that check at S/components/organisms/FailureNotice.test.tsx:295, `classList.contains('z-55')` | FAIL (non-blocking) |
| D04 | `screens-fit` 49: a touch begun in the half second after leaving never reaches the page, even when the page is busy | "keeps a touch begun in time from a page too busy to read it before two seconds", S/lib/second-touch.adapter.test.ts:100, `toEqual(WHOLE_TOUCH.map(() => false))`. Red probe: it fails when the guard reads the time of delivery | PASS |
| D05 | The height of a screen gives the notice its room | S/components/organisms/AppShell.test.tsx:93, `expect(tokens).toContain('--screen-height: calc(100svh - var(--failure-notice-height, 0px));')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file in the feature's commit. The grep for a module-level `Map`, `Set` or `let` finds nothing in the eight component and library sources searched | PASS |

## Blocking findings

- C03 — Two mutants survive at S/lib/page-header-room.adapter.ts:14, because `element === null` repeats what `!holder` already says. The mutation gate fails.

## Non-blocking findings

- D03 — No test fails when the notice of a scene loses its place above the sheets, or keeps its room on the page.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- C03: after grading the three files, the script started a dry run of the whole app, because the merge changed `apps/pragma/vitest.config.ts`. I stopped that dry run, so it has no result here. It grades nothing of this feature.
- Question, not measured: when a song is deleted before the song list was ever read on that phone, does the catalogue, which opens at once, read the list before the server has applied the deletion? `waitForKeptChanges` (S/lib/outbox-reads.setup.ts) holds a read back only when it already has data.

## Verdict: FAIL
