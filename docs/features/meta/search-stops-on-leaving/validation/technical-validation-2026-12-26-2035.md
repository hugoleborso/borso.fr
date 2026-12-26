# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T20:18:11+00:00
- Round: 2
- Reviewed: 20f3ae760e8ab688ef25ec076ca0178cd2f7e907
- Touched workspaces: @borso-app/pragma

This round reads only `git diff 2ab0bd81a..HEAD`: one line of `AddSongsSearchBar.tsx`, one new test, and the spec, which gained behaviour 3 and now says "form closes" in behaviour 2. The rows of round 1 on untouched code stand in [`technical-validation-2026-12-26-2010.md`](./technical-validation-2026-12-26-2010.md) and are left out. Categories A and D walk the new claims of the spec. 0 use cases routed to /visual-validation; out of scope for this report. `organisms/` stands for `apps/pragma/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | A tab that hides the field of the *Add songs* sheet keeps the text and the search | organisms/SetlistSongPicker.tsx:93-94 | `const [query, setQuery] = useState('');` and `useSettledValue('', SEARCH_DEBOUNCE_MS)` both live in the parent, which stays mounted when `sourceViews[source]` changes | PASS |
| A02 | Behaviour 3 | A tab that hides the title of `InspirationForm` keeps the text and the search | organisms/InspirationForm.tsx:66, and the wrapper `hidden={step !== 'song'}` | The field is hidden, not unmounted. Throwaway test: type `Call me`, tap *Passage*, wait 500 ms, tap back. The title reads `Call me` and the hit `Call Me Maybe` is listed | PASS |
| A03 | Behaviours 3 and 4 | "A tab that hides the field while its form stays open keeps the typed text, so it keeps the search too", held by "the seven fields of Pragma" | organisms/SongEditForm.tsx:276, `{panelBySection[section]}`; organisms/SongIdentityFields.tsx:39 `<SongSearch layout="dropdown" …>`; organisms/SongSearch.tsx:50 `const [query, setQuery] = useState('');` | Song edit form of a song with no source track: type `Thunder` in the song search of the *Identity* section, open *Links* before the delay ends, wait 1.5 s, come back to *Identity*, wait 1.5 s. The field is empty, 0 requests to `/api/songs/search`, no hit. The spec asks for the text and its results. Control without the tab change: text `Thunder`, 1 request, 1 hit. Measured with a throwaway test. The section change unmounts `SongSearch`, which owns both the text and the timer. Introduced: the code is pre-existing, the claim it breaks is new in `20f3ae760` | FAIL (blocking) |
| A04 | Behaviour 3 | "The *Add songs* sheet lost that search before" | base version of organisms/SetlistSongPicker.tsx, `onSearchMount={cancelSearchOnUnmount}` | See R03 | PASS |

The other fields sit in no tabbed form. `BarPlaceSearch` is drawn by `BarForm` before its tabs exist (`if (isSearchingPlace) return <BarPlaceSheet …>`), and `AddSongForm`, `RegistrationFollowUpSheet`, `SuggestSongField` and `BrainSearch` draw no tabs.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, `InspirationForm` still searches after its title is hidden by the *Passage* tab | `20f3ae760` spec.md: behaviour 2 now reads "When the form, the sheet or the page that holds the field closes", the second remedy the finding offered. Behaviour 3 describes what the form does, as A02 measured | PASS |
| R02 | D05, no test covers a field that leaves the screen while its form stays open | `20f3ae760` organisms/SetlistSongPicker.test.tsx:303 covers it for the *Add songs* sheet. The *Passage* step is D02 below | PASS |
| R03 | A05, dismissed: "the old cancel left the typed title without its results on the way back" | Claim run: the new test against the base versions of `SetlistSongPicker.tsx` and `AddSongsSearchBar.tsx` passes the assertion on the text (:314) and fails on the search (:315), expected `'Psycho Chicken'`, received `''`. The title stayed and its search was lost, as the commit says | PASS |
| R04 | B04, leftover `{ ...props }` | `20f3ae760` organisms/AddSongsSearchBar.tsx:26 `export function AddSongsSearchBar(props: AddSongsSearchBarProps)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `AddSongsSearchBar.tsx` and `SetlistSongPicker.test.tsx` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | only `as const`, `as const satisfies`, import aliases, `expect.any` and test text | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `AddSongsSearchBar.tsx` read in full, blueprint `molecule-presentational` printed | no bullet broken | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 2ab0bd81ac601214e87092e7df07ab3454f23f45 --coverage --reporter=verbose` (16 files, 523 tests, among them `SetlistSongPicker.test.tsx` with the new test) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm run typecheck` | 0 | PASS |
| C03 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | 0 missing | PASS |

`@borso-app/talos` and `@borso/shared` were not run again: no file of theirs changed since round 1.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3: a tab hides the field of the *Add songs* sheet, the text and the search stay | `it('shows the search of the typed title when another tab was opened before it started')` at organisms/SetlistSongPicker.test.tsx:303; `expect(screen.getByRole('searchbox')).toHaveProperty('value', 'Psycho Chicken')` (:314) and `expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('Psycho Chicken')` (:315) | PASS |
| D02 | 3: the *Passage* tab hides the title of `InspirationForm`, the text and the search stay | (none found). `it('shows the song or the passage, never both, …')` changes step with nothing typed. Failing case: a `settleNow('')` added to the step change would lose the search and leave every test green. Non-blocking because the behaviour is right today, as A02 measured. Introduced: this branch, with behaviour 3. Fix size: one file | FAIL (non-blocking) |
| D03 | 3: a section change hides the song search of `SongEditForm`, the text and the search stay | (none found). `it('keeps a track picked for the song when another tab opens')` in SongEditForm.test.tsx picks a hit before it leaves, so it never leaves with a search waiting. It shares the cause and the fix of A03 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes no database and keeps no server state | `git diff --name-only 2ab0bd81a..HEAD` lists one component, one test and files under `docs/`; no `api/` file | PASS |

## Blocking findings

- A03 — the new behaviour 3 is false for the song search of `SongEditForm`: a section change empties the field and drops the search. Either the spec limits behaviour 3 to the forms that keep the text (*Add songs*, `InspirationForm`) and says that this one drops both, or the text and the settled value move above the sections.
- D03 — no test covers that case, whichever way A03 is settled.

## Non-blocking findings

- D02 — no test covers a title typed in `InspirationForm` before the *Passage* tab.

## Notes

- In `SongEditForm` the text and the search leave together, so no typed title is shown without its results. The mismatch is between the spec and the screen, and the lost text predates this branch.
- Probes ran as temporary test files, or as base versions copied over and then restored. `git status` was clean before this report and the friction line were written.

## Verdict: FAIL
