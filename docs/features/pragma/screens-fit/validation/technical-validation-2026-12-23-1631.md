# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md), behaviour 48
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 411845c462166a3b138bad1c8a09b7fccb578100
- Run at: 2026-12-23T16:32:49Z
- Round: 1, on the revision made after [the 15:53 report](technical-validation-2026-12-23-1553.md)
- Reviewed: 53f2a54541bc62ce7cd7fc3d489b547a174c3035
- Touched workspaces: @borso-app/pragma (`site` only)

One finding blocks. A song in a single setlist whose name is over 60 characters now reads "Dans 1 setlists" (A05).

This report reads the diff since the base under `apps/pragma/site`, and its spec. That is one source file, two test files and the text of behaviour 48. No merge sits in the range. Refusals of saves are out of scope, by the brief.

2 claims routed to /visual-validation; out of scope for this report. They are the fit of the setlist line above the record button at 375 px, and the scroll of the sheet. The commit message says the line "never takes more than three lines". I did not measure it.

Paths are relative to `apps/pragma/site/src/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | The brief passes `none` | UNVERIFIABLE (non-blocking) |
| A01 | 48 | The setlists are named in one sentence while their names hold in 60 characters | routes/catalog/song-page.core.ts:37 | `names.length > LONGEST_NAMES_WRITTEN_ON_THE_PAGE`, the constant being 60 at :26, else `{ kind: 'written', messageKey: 'catalog.inSetlists', names }` | PASS |
| A02 | 48 | Commas included | routes/catalog/song-page.core.ts:36 | `const names = holding.map((setlist) => setlist.name).join(SETLIST_NAME_SEPARATOR);`. The length is read after the join, so it counts each comma and its space | PASS |
| A03 | 48 | Beyond, it says how many, such as "Dans 5 setlists" | components/molecules/SongSetlistsLine.tsx:34 | `{t('catalog.inManySetlists', { total: line.setlists.length })}`, with `"Dans {{total}} setlists"` at i18n/fr.json:247 | PASS from two setlists on. One setlist is A05 |
| A04 | 48 | A tap opens a sheet that lists them all by name | components/molecules/SongSetlistsLine.tsx:32 and :43 | `onClick={() => setIsListOpen(true)}`, then `{line.setlists.map((setlist) => (` with `{setlist.name}` | PASS |
| A05 | 48 and 44 | The line stays right for one setlist with a long name | routes/catalog/song-page.core.ts:37-38, i18n/fr.json:247, i18n/en.json:247 | **Failing case:** a song in one setlist whose name has 61 characters. The page shows "Dans 1 setlists" in French and "In 1 setlists" in English, measured by rendering `SongSetlistsLine` in both. The name is hidden behind a tap that lists one row. A setlist name may have 120 characters (`SETLIST_NAME_MAX_LENGTH` at `apps/pragma/domain/input-limits.core.ts:22`). Before this diff the count started at four setlists, so this could not happen, and the name was written whole. Behaviour 44 says "A longer name still shows whole, and the page may then scroll". Introduced: this branch. Fix size: one file, by always naming a lone setlist. A singular form of the key would fix the grammar only | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the three changed files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `song-page.core.ts` read in full against each | No finding. `describeSetlistsOfSong` stays pure and the new constant says what it bounds. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 411845c462166a3b138bad1c8a09b7fccb578100 --coverage --reporter=verbose --maxWorkers=1` | 0. 5 files, 49 tests, `song-page.core.test.ts` and `SongSetlistsLine.test.tsx` among them, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | not run |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 411845c462166a3b138bad1c8a09b7fccb578100 apps/pragma` | 0. `song-page.core.ts` 22 of 22 killed | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | `find` over the app, none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 48. Short names are written on the page | "names the setlists on the page while their names are short" at components/molecules/SongSetlistsLine.test.tsx:20, `expect(screen.getByText('In Short set, Bars')).toBeTruthy()` | PASS |
| D02 | 48. The limit is 60 characters, commas included | "names the setlists up to 60 characters in all, and lists them apart beyond" at routes/catalog/song-page.core.test.ts:42. Names of 29 and 29 with the separator make 60 and give `kind: 'written'`. Names of 29 and 30 make 61 and give `toEqual({ kind: 'counted', setlists })` | PASS |
| D03 | 48. Beyond, the line gives the count | "counts setlists with long names, and names them all in a sheet on a tap" at components/molecules/SongSetlistsLine.test.tsx:26, `getByRole('button', { name: 'In 2 setlists' })` | PASS |
| D04 | 48. A tap opens a sheet that lists them all by name | Same test, `toEqual([LONG_NAME, 'Bars of the old town'])` on the list items of the dialog | PASS |
| D05 | 48 and 44. One setlist with a name over 60 characters | (none found). Both tests of the count use two setlists. It is the missing test of A05 and closes with it | FAIL (blocking) |
| D06 | 48. The line fits above the record button, and the sheet scrolls | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state per process? | `--stat` lists no service, repository or controller. The only new module-level value is `const LONGEST_NAMES_WRITTEN_ON_THE_PAGE = 60` at routes/catalog/song-page.core.ts:26 | PASS |

## Blocking findings

- A05 — a song in one setlist with a name over 60 characters reads "Dans 1 setlists" and "In 1 setlists", and hides the name.
- D05 — no test covers that case.

## Non-blocking findings

None.

## Notes

- A00: the brief gives no plan, so the files come from the diff.
- Behaviour 48 does not say what one setlist with a long name shows. Its rule taken alone gives a count of one, and behaviour 44 asks for the whole name. Should 48 say that a lone setlist is always named?
- If a lone setlist is always named, a name of 61 to 120 characters takes more lines above the record button. Behaviour 44 accepts that the page then scrolls.
- No test writes four or more short names on the page, the case the old limit of three refused. The code has no limit on the number left, so nothing fails today.

## Verdict: FAIL
