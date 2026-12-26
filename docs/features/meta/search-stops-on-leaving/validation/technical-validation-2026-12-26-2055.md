# Technical validation — A search stops when its form closes

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/pragma-search-stops-on-leaving
- Base: 20f3ae760e8ab688ef25ec076ca0178cd2f7e907
- Run at: 2026-12-26T20:21:33+00:00
- Round: 1
- Reviewed: 7a2ae844107f95485da25ae66fd4d69f3aba4640
- Touched workspaces: @borso-app/pragma

The previous report was a round 2, so this is round 1 on the revision made since, `git diff 20f3ae760..HEAD`: two new tests, the reworded behaviour 3, and files under `docs/`. No production source changed. The rows on everything else stand in [`technical-validation-2026-12-26-2010.md`](./technical-validation-2026-12-26-2010.md) and [`technical-validation-2026-12-26-2035.md`](./technical-validation-2026-12-26-2035.md) and are left out. Categories A and D walk behaviour 3, the only claim that changed. 0 use cases routed to /visual-validation; out of scope for this report. `organisms/` stands for `apps/pragma/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | The *Add songs* sheet keeps the text and the search | organisms/SetlistSongPicker.tsx:93-94 | `const [query, setQuery] = useState('');` and `useSettledValue('', SEARCH_DEBOUNCE_MS)` both live in the parent, which stays mounted when the tab changes | PASS |
| A02 | Behaviour 3 | The inspiration form keeps the text and the search | organisms/InspirationForm.tsx:66 and :156 | `useSettledValue('', SEARCH_DEBOUNCE_MS)` lives in the form, and the field is only hidden: `hidden={step !== 'song'}` | PASS |
| A03 | Behaviour 3 | The form that edits a song drops both (blocking finding A03 of the previous report) | organisms/SongEditForm.tsx:276, organisms/SongIdentityFields.tsx:39, organisms/SongSearch.tsx:50-51 | `{panelBySection[section]}` unmounts `<SongSearch layout="dropdown" …>`, which owns both `const [query, setQuery] = useState('');` and `useSettledValue('', DEBOUNCE_MS)` | PASS |
| A04 | Behaviour 3 | "as before" for the form that edits a song | base version of organisms/SongSearch.tsx | The new test at organisms/SongEditForm.test.tsx:254 also passes with `SongSearch.tsx` of `2999ec6e9` put in place: empty text, 0 requests | PASS |
| A05 | Behaviour 3 | "The *Add songs* sheet lost the search alone before" | base version of organisms/SetlistSongPicker.tsx | Measured in row R03 of the previous report: on the base, the text stays and the search is `''`. Nothing it read has changed since | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on `InspirationForm.test.tsx` and `SongEditForm.test.tsx` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | only `as const`, `expect.any(String)` and the text of a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | no source file, `VOCABULARY.md` or `INVARIANTS.md` changed; both new test titles read against the test-name bullet of `10-testing.md` | each title states the behaviour and its condition | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 20f3ae760e8ab688ef25ec076ca0178cd2f7e907 --coverage --reporter=verbose` (2 files, 25 tests: `InspirationForm.test.tsx` and `SongEditForm.test.tsx`, with both new tests) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C03 | @borso-app/pragma e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3: the *Add songs* sheet keeps both | `it('shows the search of the typed title when another tab was opened before it started')` at organisms/SetlistSongPicker.test.tsx:303; `expect(songSearch.useSongSearch).toHaveBeenLastCalledWith('Psycho Chicken')` (:315) | PASS |
| D02 | 3: the inspiration form keeps both, and the results show on return (finding D02 of the previous report) | `it('shows the results of the typed title when the passage was opened before the search started')` at organisms/InspirationForm.test.tsx:133; `expect(readValue('Title')).toBe('Call me')` (:141) and `expect(await screen.findByRole('button', { name: /Call Me Maybe/ })).toBeTruthy()` (:142). Probe: a `settleNow('')` added to the step change fails it at :142 | PASS |
| D03 | 3: the form that edits a song drops both (blocking finding D03 of the previous report) | `it('drops the typed search and its text together when another tab opens')` at organisms/SongEditForm.test.tsx:254; `expect(screen.getByRole('searchbox')).toHaveProperty('value', '')` (:264) and `expect(stub.calls).toEqual([])` (:265). Probes: keeping the identity panel mounted fails it at :264 with `thunder`; the same steps without the tab change send 1 request and fail :265, so the empty list is not empty by accident | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes no database and keeps no server state | `git diff --name-status 20f3ae760 HEAD` lists two site tests and files under `docs/`; no `api/` file | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- `--coverage` in C01 printed `Unknown% (0/0)`, because this revision changes no source file. The tests ran and are named in the log.
- Probes edited tracked files, which were restored from copies. `git status` was clean before this report was written.

## Verdict: PASS
