# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 7a2ae844107f95485da25ae66fd4d69f3aba4640
- Run at: 2026-12-26T21:25:00+00:00
- Round: 2
- Reviewed: 5e0086fb96fb86d4e3fb3b7e0f719990915d087f
- Touched workspaces: @borso-app/pragma, @borso-app/talos

The previous report, [`technical-validation-2026-12-26-2105.md`](./technical-validation-2026-12-26-2105.md), was a round 1 that failed. This round reads only `git diff 4a8c731eb..HEAD`: the one fix commit `5e0086fb9`. The other rows stand in the earlier reports and are left out. The fix brings no new scope. 1 use case (behaviour 7, whose wording changed) routed to /visual-validation; out of scope for this report. `organisms/` stands for `apps/pragma/site/src/components/organisms/`, `catalog/` for `apps/pragma/site/src/routes/catalog/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5, sentence added by the fix | "A title carried from the search of the songs to *Add a song* is cut at the same length" | catalog/add-song.core.ts:117-120, catalog/AddSongPage.tsx:24 | `return title.trim().slice(0, SONG_TEXT_FIELD_MAX_LENGTH);` and `<AddSongForm initialTitle={readSearchedTitle(searchParams)} />`, the only place in `site/src` outside tests that renders the form | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, blocking: a search of more than 256 letters carried to *Add a song* was refused | `5e0086fb9` catalog/add-song.core.ts:119. Probe, a temporary test in jsdom with a stubbed `fetch`: the page opened with 300 letters sends `GET /api/songs/search` with 256 and `POST /api/songs` with a title of 256, both within the API's limit of 256. The browser run of round 1 was not repeated | PASS |
| R02 | D05, blocking: no test opened *Add a song* with a title over the limit | `5e0086fb9` catalog/AddSongPage.test.tsx:188; see D01 | PASS |
| R03 | D06, non-blocking: no test held the limit of the inspiration title or of the Talos search | `5e0086fb9` organisms/InspirationForm.test.tsx:209 and apps/talos/site/src/components/organisms/BrainSearch.test.tsx:15; see D03 and D04 | PASS |
| R04 | D06, the follow-up sheet, dismissed: "The follow-up sheet cannot open, so its limit has no test" | The reason holds. organisms/ConcertSignUpCard.tsx:41 has `const IS_FOLLOW_UP_ASKED = false;`, :76 `setIsFollowUpOpen(IS_FOLLOW_UP_ASKED)` and :168 `setIsFollowUpOpen(false)` are the only two calls that set the state, which starts at `false` (:55), and no other source file renders the sheet | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the six changed files under `apps/` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | only `as const`, `expect.any(String)` and the text of a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `add-song.core.ts` and `AddSongPage.tsx` read in full | no bullet broken by the fix. The limit comes from `domain/input-limits.core.ts`, and the new function is pure, as its blueprint `core-decision` asks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 4a8c731ebbb22379028290beb8e0cf359dd0f717 --coverage --reporter=verbose` (17 files, 496 tests, `AddSongPage.test.tsx`, `add-song.core.test.ts` and `InspirationForm.test.tsx` among them; coverage 100%) | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 4a8c731ebbb22379028290beb8e0cf359dd0f717 --coverage --reporter=verbose` (1 file, 1 test: `BrainSearch.test.tsx`) | 0 | PASS |
| C03 | both, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | both | `pnpm --filter <pkg> run typecheck` | 0 | PASS |
| C05 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 5: *Add a song*, opened with a title over the limit | `it('starts on no more letters than a title may have, however long the search was')` at catalog/AddSongPage.test.tsx:188; `toHaveProperty('value', 'a'.repeat(SONG_TEXT_FIELD_MAX_LENGTH))` (:190). Probe: without the `.slice` it fails at :190 | PASS |
| D02 | 5: the cut itself | `it('keeps no more letters than a title may have')` in `describe('readSearchedTitle')`, catalog/add-song.core.test.ts; `expect(readSearchedTitle(new URLSearchParams({ title: … }))).toBe(title)`, the input being one letter over the limit | PASS |
| D03 | 5: the inspiration title | `it('takes no title longer than the search accepts')` at organisms/InspirationForm.test.tsx:209; `toHaveProperty('maxLength', SONG_TEXT_FIELD_MAX_LENGTH)` (:211). Probe: without `maxLength` it fails at :211 | PASS |
| D04 | 5: the search of Talos | `it('takes no more letters than the search accepts')` at apps/talos/site/src/components/organisms/BrainSearch.test.tsx:15; `toHaveProperty('maxLength', SEARCH_QUERY_MAX_LENGTH)` (:23). Probe: without `maxLength` it fails at :23 | PASS |
| D05 | 7: no scroll under one notice | - | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The fix writes no database and keeps no server state | `git diff 4a8c731eb HEAD --stat` lists six site files and files under `docs/`; no `api/` file | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Behaviour 7 now says "Under one notice" where it said "Under a banner". That matches the measurements of round 1 (row A06): nothing scrolls with one notice, and two notices at once do make the form scroll. The spec no longer claims anything about two.
- C02 printed `Unknown% (0/0)` for coverage, because the fix changes no Talos source file.
- The probes edited tracked files, which were restored from copies. `git status` was clean before this report was written.

## Verdict: PASS
