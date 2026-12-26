# Technical validation — A search stops when its field leaves the screen

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T20:10:00+00:00
- Round: 1
- Reviewed: 2ab0bd81ac601214e87092e7df07ab3454f23f45
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso/shared

The spec is in the short form, so categories A and D are built from its *Behaviour* bullets and the files come from the diff. 0 use cases routed to /visual-validation; out of scope for this report. `organisms/` below stands for `apps/pragma/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A search starts once the typing has stopped for the delay | packages/shared/settled-value/settled-value.setup.ts:32 | `settleLater: (value) => { clearTimeout(timer); timer = setTimeout(() => settleNow(value), delayMs); }` | PASS |
| A02 | Behaviour 1 | The delays do not change | organisms/AddSongForm.tsx:43, BarPlaceSearch.tsx:17, InspirationForm.tsx:51, RegistrationFollowUpSheet.tsx:33, SetlistSongPicker.tsx:73, SongSearch.tsx:17, SuggestSongField.tsx:15; apps/talos/site/src/components/organisms/brain-search.core.ts:5 | `git diff <base> HEAD -G"DEBOUNCE_MS = " --stat` prints nothing; e.g. `const SEARCH_DEBOUNCE_MS = 400;` | PASS |
| A03 | Behaviour 2 | A waiting search never starts when the field's component unmounts | packages/shared/settled-value/settled-value.setup.ts:27 | `listeners.delete(onSettled); if (listeners.size === 0) clearTimeout(timer);` | PASS |
| A04 | Behaviour 2 | A waiting search never starts when the title field of `InspirationForm` leaves the screen by a step change | organisms/InspirationForm.tsx:66, and the `hidden={step !== 'song'}` wrapper | New inspiration, type `Call me` in *Title*, tap the *Passage* tab before 400 ms. The field is gone from the accessible screen (`queryByRole('textbox', { name: 'Title' })` is `null`) with 0 requests sent, then `GET /api/songs/search?q=Call+me` is sent. The spec allows no request. Measured with a throwaway test. The field is hidden, not unmounted, so the hook's last reader never leaves. Introduced: pre-existing behaviour, which this spec now rules out | FAIL (blocking) |
| A05 | Behaviour 2 | A waiting search never starts when the search bar of `SetlistSongPicker` leaves the screen by a tab change | organisms/SetlistSongPicker.tsx:94 | Type `Psycho Chicken`, tap the *Setlists* tab before 400 ms, wait 5 s, tap the catalogue tab: `useSongSearch('Psycho Chicken')` is called. With the base versions of the two files the same probe gives no such call, because `ref={onSearchMount}` cancelled when the input itself unmounted. The hook lives in the parent, which stays mounted. Introduced: this branch. Non-blocking because no search runs while the field is away, and the one that runs on return matches the text still in the field | FAIL (non-blocking) |
| A06 | Behaviour 3 | The seven fields of Pragma go through the shared timer | organisms/AddSongForm.tsx:52, BarPlaceSearch.tsx:42, InspirationForm.tsx:66, RegistrationFollowUpSheet.tsx:86, SetlistSongPicker.tsx:94, SongSearch.tsx:51, SuggestSongField.tsx:30 | `useSettledValue('', DEBOUNCE_MS)` in each; apps/pragma/site/src/lib/settled-value.hook.ts:16 `useState(() => createSettledValue(initialValue, delayMs))` | PASS |
| A07 | Behaviour 3 | The search of Talos goes through the shared timer | apps/talos/site/src/lib/debounced-value.hook.ts:16 | `const [store] = useState(() => createSettledValue(initialValue, delayMs));` | PASS |
| A08 | Behaviour 3 | `packages/shared/settled-value/` is the one place that owns the timer | packages/shared/settled-value/settled-value.setup.ts:15 | `let timer: ReturnType<typeof setTimeout> \| undefined;`; `grep -rn debounce.utils apps/pragma/site/src` leaves only its test and three adapters, which *Out of scope* names | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <17 changed source, test and config files>` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE "\bas [A-Za-z]"` on the same files | only `as const` and `as const satisfies`; no `any` | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the 11 changed source files read in full, blueprints `machine-singleton` and `hook-external-store` printed | no bullet broken; `subscribe` and `read` keep one identity per store, so nothing resubscribes on render | PASS |
| B04 | Style: leftover rest pattern | read in full | `export function AddSongsSearchBar({ ...props }: AddSongsSearchBarProps)` at organisms/AddSongsSearchBar.tsx:26. The rest existed to separate `onSearchMount`, now removed, so it only copies the props; `(props: AddSongsSearchBarProps)` says the same. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Shared module used by two apps | `pnpm exec tsx scripts/quality/check-shared-package-admission.ts` | exit 0, "every module of packages/shared is imported by 2 apps or more" | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --coverage --reporter=verbose` (29 files, 652 tests, among them `settled-value.hook.test.tsx`, `SetlistSongPicker.test.tsx`, `InspirationForm.test.tsx`, `SongSearch.test.tsx`, `SuggestSongField.test.tsx`) | 0 | PASS |
| C02 | @borso-app/talos | same command with `--filter @borso-app/talos` (10 files, 147 tests, among them `debounced-value.hook.test.tsx`, `App.memory.test.tsx`) | 0 | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --reporter=verbose` (`settled-value.setup.test.ts`, 4 tests) | 0 | PASS |
| C04 | pragma, talos e2e | not run: no api/ or domain/ file changed | - | PASS |
| C05 | all three | every `*.utils.ts` has a sibling test | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: a search starts once the typing has stopped | `it('settles on the last value once the typing has stopped for the delay')` at packages/shared/settled-value/settled-value.setup.test.ts:14; `expect(onSettled).not.toHaveBeenCalled()` (:23) then `expect(query.read()).toBe('Bohemian')` (:26). In a field: `it('searches the music service for a typed title once the typing pauses')` in SetlistSongPicker.test.tsx, `expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('Psycho Chicken')` | PASS |
| D02 | 1: the delays do not change | **structural:** the eight constants cited in A02 are untouched by the diff and passed as they are to the hook | PASS |
| D03 | 2: the component unmounts, in Pragma | `it('leaves no timer behind when its component leaves the screen')` at apps/pragma/site/src/lib/settled-value.hook.test.tsx:42; `expect(vi.getTimerCount()).toBe(0)` (:47) | PASS |
| D04 | 2: the component unmounts, in Talos | same title in apps/talos/site/src/lib/debounced-value.hook.test.tsx; `expect(vi.getTimerCount()).toBe(0)` (:44) | PASS |
| D05 | 2: the field leaves the screen while its form or sheet stays open (the *Passage* step, the *Setlists* tab) | (none found). `it('shows the song or the passage, never both, …')` in InspirationForm.test.tsx changes step with nothing typed; the two *Setlists* tab tests of SetlistSongPicker.test.tsx type nothing either | FAIL (blocking) |
| D06 | 3: the eight searches hold 1 and 2 through the shared module | **structural:** each calls the tested hook at the lines of A06 and A07, and none keeps a timer of its own | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes no database and keeps no server state | The diff holds no `api/` file. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let ' packages/shared/settled-value/settled-value.setup.ts` prints nothing: the timer and listeners are local to each `createSettledValue` call, one per mounted component | PASS |

## Blocking findings

- A04 — `InspirationForm` still sends `GET /api/songs/search` after its title field has left the screen by the *Passage* tab. Either the step change drops the waiting search, or the spec says that behaviour 2 is about the form closing.
- D05 — no test covers a field that leaves the screen while its form or sheet stays open.

## Non-blocking findings

- A05 — `SetlistSongPicker` used to cancel a waiting search on a change of tab and no longer does. Commit `b55ce6e1f` says the shared value replaces that cancel, which holds for closing the sheet only.
- B04 — `{ ...props }` in `AddSongsSearchBar` is a leftover.

## Notes

- `RegistrationFollowUpSheet` and `SuggestSongField` now also drop a waiting search when a result is picked (`settleNow('')`), where the base only emptied the settled value. The spec does not name it. It looks like an improvement, and the shared test `settles at once and drops the value that was waiting` covers the mechanism.
- Probes were run as temporary test files and removed; the tree was clean before this report was written.

## Verdict: FAIL
