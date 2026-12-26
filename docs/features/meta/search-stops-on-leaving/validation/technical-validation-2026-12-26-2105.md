# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 7a2ae844107f95485da25ae66fd4d69f3aba4640
- Run at: 2026-12-26T21:20:00+00:00
- Round: 1
- Reviewed: 4a8c731ebbb22379028290beb8e0cf359dd0f717
- Touched workspaces: @borso-app/pragma, @borso-app/talos

The previous report passed, so this is round 1 on the revision made since, `git diff 7a2ae8441..HEAD`: behaviours 5 to 9 of the spec and their code. The rows on behaviours 1 to 4 stand in the three earlier reports and are left out. The spec is in the short form, so categories A and D come from its *Behaviour* bullets and the files from the diff. 3 use cases (behaviours 7, 8 and 9) routed to /visual-validation; out of scope for this report. Category A still gives the measurements taken here in a browser, on the local dev server with a seeded database. `organisms/` stands for `apps/pragma/site/src/components/organisms/`, `molecules/` for its neighbour.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5 | The search on *Add a song* takes no more letters than its API accepts | organisms/AddSongForm.tsx:52-55, routes/catalog/AddSongPage.tsx:24, routes/catalog/add-song.core.ts:109 | `maxLength` bounds typing only. The form also starts from the address: `useSettledValue(initialTitle.trim(), …)`, and `buildAddSongPath(search)` (routes/catalog/CatalogPage.tsx:150) puts the unbounded catalogue search there. Failing case, run in the browser: 300 letters in the search of *Morceaux*, then *Ajouter un morceau*. The title field holds 300 letters (its `maxLength` is 256), `GET /api/songs/search` answers 400 `too_big, maximum 256`, and the page says "Les dernières données n'ont pas pu être chargées. Vérifie la connexion." Pressing *Ajouter* then sends `POST /api/songs`, which answers 400 too | FAIL (blocking) |
| A02 | Behaviour 5 | The other six fields of Pragma are bounded | organisms/SongSearch.tsx:81, BarPlaceSearch.tsx:63, SuggestSongField.tsx:67, RegistrationFollowUpSheet.tsx:213, AddSongsSearchBar.tsx:37, InspirationForm.tsx:172 | `maxLength={SEARCH_QUERY_MAX_LENGTH}` on the first four, `maxLength={SONG_TEXT_FIELD_MAX_LENGTH}` on the last two. Both are 256, each of these fields starts empty or from a stored title, and every search sends the trimmed text alone | PASS |
| A03 | Behaviour 5 | The search of Talos is bounded | apps/talos/site/src/components/organisms/BrainSearch.tsx:52 | `maxLength={SEARCH_QUERY_MAX_LENGTH}`, the 200 of apps/talos/domain/search.core.ts:1; the field starts at `''` | PASS |
| A04 | Behaviour 5 | The API reads the same limit, and no limit moved | apps/pragma/api/src/audience/audience.schema.ts:59, bars/bars.schema.ts, songs/songs.schema.ts:274, apps/talos/api/src/search/search.schema.ts | `q: z.string().min(1).max(SEARCH_QUERY_MAX_LENGTH)`; the replaced values were 256, 256, 256 and 200 | PASS |
| A05 | Behaviour 6 | The vote sheet shows its title once | organisms/SuggestSongField.tsx:56, routes/vote/VotePage.tsx:109 | the `<h2>` of the field is gone; `title={t('audience.suggestTitle')}` of the `Sheet` stays, and the field keeps its `aria-label` | PASS |
| A06 | Behaviour 7 | Under a banner at 375 by 553, the form scrolls only through its results | organisms/InspirationForm.tsx:155, :293, :296 | `low-phone-with-strip:gap-1.5` and `low-phone-with-strip:h-11 low-phone-with-strip:min-h-11`. Measured under a real refusal banner (49 px): *Passage* with a video 306 px in 306, with no note, a one-line note and a four-line note; *Morceau* with results 300 px outside the list for 306. See Notes for two notices at once | PASS |
| A07 | Behaviour 8 | The two *Passage* fields stay level when a label wraps at 320 px | molecules/PassageSecondField.tsx:28 | `flex flex-col justify-end gap-1`. Measured at 320 by 568: labels of 40 and 20 px, both inputs at 291 px, in French and in English, whichever label wraps | PASS |
| A08 | Behaviour 9 | The *Sur Deezer* heading lines up with its songs | molecules/SongSearchHits.tsx:49 | `px-1` removed. Measured at 320 px: heading text and rows all at 16 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed file under `apps/` | exit 0 | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | only `as const`, import aliases, `expect.any` and test text | PASS |
| B03 | Standards checklist, every `reviewer` bullet | changed source files read against the bullets | no bullet broken. The search limits moved to `domain/`, as `02-purity-and-core-files.md` asks, and no site copy remains | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 7a2ae844107f95485da25ae66fd4d69f3aba4640 --coverage --reporter=verbose` (192 files, 2295 tests, `BarPlaceSearch.test.tsx` among them; coverage 100%) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 7a2ae844107f95485da25ae66fd4d69f3aba4640 --reporter=verbose` (70 files, 834 tests) | 0 | PASS |
| C03 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 7a2ae844107f95485da25ae66fd4d69f3aba4640 --coverage --reporter=verbose` (15 files, 210 tests; coverage 100%) | 0 | PASS |
| C04 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed 7a2ae844107f95485da25ae66fd4d69f3aba4640 --reporter=verbose` (29 files, 286 tests, `search.controller.test.ts` among them) | 0 | PASS |
| C05 | both | `pnpm --filter <pkg> run typecheck` | 0 | PASS |
| C06 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: the source track search | `it('takes no more letters than the search accepts')` at organisms/SongSearch.test.tsx:113; `toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH)` (:119) | PASS |
| D02 | 5: the bar search | same title at organisms/BarPlaceSearch.test.tsx:14; same assertion (:20) | PASS |
| D03 | 5: the vote suggestion | `it('takes no more letters than the search accepts, and repeats no title of its sheet')` at organisms/SuggestSongField.test.tsx:88; same assertion (:90) | PASS |
| D04 | 5: the *Add songs* sheet | `it('takes no title longer than a song may have, since the typed title can become one')` at organisms/SetlistSongPicker.test.tsx:319; `toHaveProperty('maxLength', SONG_TEXT_FIELD_MAX_LENGTH)` (:321) | PASS |
| D05 | 5: *Add a song*, opened with a long title in its address | (none found). `it('starts on the title, focused, carrying what was searched')` in routes/catalog/AddSongPage.test.tsx opens with `get luck` only. Same cause and fix as A01 | FAIL (blocking) |
| D06 | 5: the search of Talos, the sign-up follow-up sheet and the inspiration title | (none found): `grep -rn maxLength --include=*.test.tsx` lists only the four tests of D01 to D04. Failing case: deleting `maxLength` at BrainSearch.tsx:52, RegistrationFollowUpSheet.tsx:213 or InspirationForm.tsx:172 breaks no assertion on it. Non-blocking because the code is right today (A02, A03) | FAIL (non-blocking) |
| D07 | 6: the vote sheet shows its title once | `it('takes no more letters than the search accepts, and repeats no title of its sheet')` at organisms/SuggestSongField.test.tsx:88; `expect(screen.queryByRole('heading')).toBeNull()` (:91) | PASS |
| D08 | 7: no scroll under a banner | - | routed to /visual-validation |
| D09 | 8: the *Passage* fields stay level | - | routed to /visual-validation |
| D10 | 9: the *Sur Deezer* heading lines up | - | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The revision writes no database and keeps no server state | The only `api/` files of `git diff --name-status 7a2ae8441 HEAD` are four `*.schema.ts`, where `.max(SEARCH_QUERY_MAX_LENGTH)` replaces a local constant; no service, repository or controller changed | PASS |

## Blocking findings

- A01 — a catalogue search of more than 256 letters, carried to *Add a song*, still sends a search the API refuses.
- D05 — no test opens *Add a song* with a title longer than the limit.

## Non-blocking findings

- D06 — no test holds the limit of the Talos search, the follow-up sheet or the inspiration title.

## Notes

- Question on A06: does "a banner" include two notices at once? With a failed read and a refused change shown together, the strip is 89 px, and *Passage* with a video needs 304 px in 266, *Morceau* with results 300 px outside its list in 266. With one notice nothing scrolls.
- A06: with a video under the banner, a note of several lines stays 44 px high and scrolls inside itself. Without a video it grows to its text (114 px for four lines).
- A01: the catalogue search itself filters on the device and calls no API, so its own missing limit breaks nothing. Its text only matters once it reaches *Add a song*.

## Verdict: FAIL
