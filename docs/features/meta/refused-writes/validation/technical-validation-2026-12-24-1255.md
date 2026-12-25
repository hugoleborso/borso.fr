# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 68a44910da169798e7a45a9dfaefcb92dc34101c
- Run at: 2026-12-24T12:55:00Z
- Round: 1
- Reviewed: 9001481a892e7654981c2064a2eb95719f4b0f3b
- Touched workspaces: @borso-app/pragma

The previous report ([1208](./technical-validation-2026-12-24-1208.md)) was a round 1 that passed, so this is round 1 on the revision made since its `Reviewed:` line. The rows this diff does not touch stand in the earlier reports and are left out. `b7ee8a42a` merged `main` above the base. The files were taken from the first-parent commits without that merge: all the code is in `apps/pragma/site/src`. 1 use case routed to /visual-validation; out of scope for this report.

The failing cases of A02, A03 and A04 were run. A probe test mounted `SetlistEditorPage` over a stubbed API that keeps the setlist in memory, removed songs through the menu and pressed `Undo`. It was deleted after the run. The same probe ran on the sources of the base for comparison.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | `Undo` puts the song and every break back, when no other removal is refused, or when the refused one was not directly before the song | apps/pragma/site/src/components/organisms/setlist-removal.hook.ts:61 | `precedingIds: itemIds.slice(0, itemIds.indexOf(entryId))`. Probe: `A B C break D`, remove A then C, A refused, `Undo` gives `A B C break D` on the screen and the server. It also holds with `Undo` pressed while both removals wait, on `A B break C D` | PASS |
| A02 | 15 | "whichever other removal was refused meanwhile" | setlist-removal.hook.ts:55-61, setlists.utils.ts `placeIdAfter` | The ids come from `entries`, the list on the screen, which no longer holds a song whose removal waits. Setlist `A B C D`: remove A, remove B, A answered 500, B accepted, `Undo` → screen and server hold `B A C D`, where the spec wants `A B C D`. Setlist `A B C break D`: remove B, remove C, B refused, `Undo` → `A C B break D`. It happens each time the refused song stood directly before the undone one, and the wrong order is stored | FAIL (blocking) |
| A03 | 15, "back where they stood" | The restored song keeps its place wherever the cached setlist is read | apps/pragma/site/src/lib/queries/setlists.utils.ts:243 | `entry.id === placeholderId ? stored : entry` keeps the `position` the `POST` answered, which is the last one, and no longer renumbers. Setlist `A B C`: remove A, `Undo` → cache `[new-A, 2], [B, 1], [C, 2]`, not marked stale. `buildPracticeSongs` sorts on `position` (routes/sessions/practice-mode.core.ts:63), so it gives `B A C` where the server holds `A B C`. The cache stays fresh for 5 minutes (`DEFAULT_STALE_TIME_MS`), and `onSettled` reads only the breaks again. `listPracticeSongIds` sorts the same way. The base gives `A B C` in the same probe, so this branch introduced it | FAIL (blocking) |
| A04 | 11 | "In Pragma's […] setlists […] a refusal shows its message in words, alone" | apps/pragma/site/src/lib/queries/setlist-entries.queries.ts:235-247 | `isPlacedOnServer(…).catch(() => false)`, then `onSuccess` moves the song last and nobody is told. Setlist `A B break C`: remove A, `Undo`, `POST` accepted, `PUT …/reorder` answered 500 → screen and server hold `B break C A`, and no `role="alert"` is on the page. The base shows no message either in the same probe, so it is older, in code this diff rewrote | FAIL (blocking) |
| A05 | 15 | "Pressed before the removal is refused, it adds no second song" | setlist-entries.queries.ts:218-220 | `if (!wasRemoved) throw new Error('the removal to undo was refused');` stands before the `POST`. The delete shares the scope and settles first, so the wait cannot block | PASS |
| A06 | 15 | "on the screen at once" | setlist-removal.hook.ts:70-71, setlist-entries.queries.ts `onMutate` | `following.returnSong(setlistId, songIndex, precedingIds, …)` and `insertEntryAfter(cache, variables.entry, variables.precedingIds)` both write before any answer | PASS |
| A07 | 16 | A song whose removal is refused is no longer announced as removed | setlist-removal.hook.ts:51, timed-offer.hook.ts:26 | `offer.withdraw(removed);` in the refusal, and `current === value ? null : current` leaves a later song's offer | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 16 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the changed code files | only words inside two test titles | PASS |
| B03 | Standards checklist: "checks that a comment documents something the code cannot say", and is true | `timed-offer.hook.ts` read in full | `clears it in every handler that ends the offer` at apps/pragma/site/src/components/molecules/timed-offer.hook.ts:13. `withdraw` (line 26) no longer clears the timer. The behaviour stays right, because `present` clears it, but the blueprint other files copy describes code that is gone; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: a name says what its function does (`docs/standards/01-naming.md`) | `setlist-entries.queries.ts` read in full | `async function isPlacedOnServer(` at apps/pragma/site/src/lib/queries/setlist-entries.queries.ts:184 sends the `PUT` that moves the song. The name reads as a question that changes nothing; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | the nine other changed source files read in full | no finding on a bullet | PASS |

## C. Tests pass

`<base>` is 68a44910da169798e7a45a9dfaefcb92dc34101c.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`, 56 files, 534 tests, with `SetlistEditorPage.test.tsx`, `setlist-entries.queries.test.tsx`, `setlist-breaks.hook.test.tsx`, `setlist-breaks.core.test.ts`, `setlists.utils.test.ts` and `timed-offer.hook.test.tsx` | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file of Pragma changed | n/a | PASS |
| C03 | mutation | `scripts/mutate-changed.sh <base>` with the five changed gated modules. `setlist-removal.hook.ts` scores 0.00, 29 mutants with no coverage. The total is 89.34 under the threshold of 100. The other four score 100. The hook has no `setlist-removal.hook.test.tsx`, and the mutation run reads only sibling tests, not `SetlistEditorPage.test.tsx`. The `mutation` job of `ci.yml` runs the same script | 1 | FAIL (blocking) |
| C04 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 15. `Undo` puts the song back on the screen at once and on the server, among songs and breaks | "shows the entry at once, then stores its note, its lineup and its place among songs and breaks" at apps/pragma/site/src/lib/queries/setlist-entries.queries.test.tsx:109. Assertions: `toEqual(['a', 'removed', 'c'])` at :120 and `['PUT', { entryIds: ['back', 'a', 'new', 'p', 'c'] }]` at :137 | PASS |
| D02 | 15. Every break is back at once on the screen | "moves a break back at once with its song, and undoes that when the return is refused" at apps/pragma/site/src/components/organisms/setlist-breaks.hook.test.tsx:201. Assertion: `songsBefore).toBe(3)` at :211 | PASS |
| D03 | 15. "whichever other removal was refused meanwhile" | None removes two songs. "after an item it followed that came back" (setlists.utils.test.ts:385) hands `placeIdAfter` a list where the refused song `z` stood before `a`, never directly before the undone song. No test reads the ids `remove` records, so A02 passed the suite | FAIL (blocking) |
| D04 | 15. Pressed before the refusal, it adds no second song | "adds no second song when Undo comes before the removal is refused" at apps/pragma/site/src/routes/setlists/SetlistEditorPage.test.tsx:167. Assertion: `stub.calls.some((call) => call.method === 'POST')).toBe(false)` at :184 | PASS |
| D05 | 16. A refused removal is no longer announced | "stops saying a song was removed once its removal is refused" at SetlistEditorPage.test.tsx:154. Assertion: `queryByText(/removed from the setlist/u)).toBeNull()` at :164 | PASS |
| D06 | 17. The menu and the rename field keep their place and width after a refusal, at every width | Layout at a width | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git log --first-parent --no-merges --name-only <base>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and the site files add no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- A02 — `Undo` stores the song on the wrong side of the one directly before it, when that one's removal was refused.
- A03 — After an `Undo`, practice mode plays the restored song in the wrong place while the cached setlist is fresh.
- A04 — An `Undo` whose place is refused leaves the song last, with no message.
- C03 — `setlist-removal.hook.ts` scores 0.00 in mutation, so the CI job fails.
- D03 — No test covers `Undo` after another removal was refused.

## Non-blocking findings

- B03 — The blueprint text of `useTimedOffer` says `withdraw` clears the timer, and it no longer does.
- B04 — `isPlacedOnServer` is named as a question and sends a write.

## Notes

- A02 on the base: the first case gives the same `B A C D`. The base also failed the two cases A01 passes, so the diff fixes part of the defect that visual row D18 reported.
- A break directly before the undone song was checked in one order only, `A B break C D`.
- The coverage summary of C01 says 100 % and does not list `setlist-removal.hook.ts`. Only the mutation run shows the gap.
- Two friction lines were added to `docs/kaizen/claude/lessons-from-pr-574.md` in the main checkout, where `scripts/kaizen.sh` writes them.

## Verdict: FAIL
