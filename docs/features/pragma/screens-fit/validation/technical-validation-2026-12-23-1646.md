# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md), behaviour 48
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 411845c462166a3b138bad1c8a09b7fccb578100
- Run at: 2026-12-23T16:48:05Z
- Round: 2, after [the 16:31 report](technical-validation-2026-12-23-1631.md)
- Reviewed: 32deb17216cc95138d40bc3ecf6f48259f3a5cf9
- Touched workspaces: @borso-app/pragma (`site` only)

Nothing blocks. Both findings of the previous report are fixed.

This report reads only `53f2a54541bc62ce7cd7fc3d489b547a174c3035..HEAD` under `apps/pragma/site` and the spec. That is one commit, 32deb1721, with no merge.

1 claim routed to /visual-validation; out of scope for this report. It is the fit of a long lone name above the record button at 375 px.

Paths are relative to `apps/pragma/site/src/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 48 | A lone setlist is named whatever its name | routes/catalog/song-page.core.ts:43 | `return holding.length > 1 && names.length > LONGEST_NAMES_WRITTEN_ON_THE_PAGE`, so one setlist always takes the `written` branch | PASS |
| A02 | 48 | A setlist without a name reads "Setlist sans titre" | routes/catalog/song-page.core.ts:37, components/organisms/SongDetail.tsx:102, i18n/fr.json:827 | `name: selectSetlistDisplayName(setlist.name, untitledName)`, called with `t('setlist.untitled')`, which is `"Setlist sans titre"` in French and `"Untitled setlist"` in English. A name of spaces counts as none (`name.trim().length > 0` in lib/setlist-name.utils.ts) | PASS |
| A03 | 48 | The 60 characters and the sheet still hold with the stand-in | routes/catalog/song-page.core.ts:42-44 | The names are joined after the stand-in is set, and `{ kind: 'counted', setlists: holding }` carries the same names to the sheet | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05. One setlist with a name over 60 characters read "Dans 1 setlists" | `32deb1721` routes/catalog/song-page.core.ts:43. The count now needs two setlists, and behaviour 48 says so | PASS |
| R02 | D05. No test covered that case | `32deb1721` routes/catalog/song-page.core.test.ts:58, a lone name of 61 characters expected as `kind: 'written'` with `names: name` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four changed files | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `song-page.core.ts` and `SongDetail.tsx` read in full against each | No finding. The fix reuses `selectSetlistDisplayName` and the key the other setlist screens use. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 53f2a54541bc62ce7cd7fc3d489b547a174c3035 --coverage --reporter=verbose --maxWorkers=1` | 0. 5 files, 51 tests, `song-page.core.test.ts` and `SongSetlistsLine.test.tsx` among them, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | not run |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 53f2a54541bc62ce7cd7fc3d489b547a174c3035 apps/pragma` | 0. `song-page.core.ts` 29 killed, none survived | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | `find` over the app, none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 48. A lone setlist is named whatever its name | "names a lone setlist however long its name" at routes/catalog/song-page.core.test.ts:58, `toEqual({ kind: 'written', messageKey: 'catalog.inSetlists', names: name })` with 61 characters | PASS |
| D02 | 48. A setlist without a name has its stand-in | "gives a setlist without a name its stand-in" at routes/catalog/song-page.core.test.ts:69, `toMatchObject({ names: 'Concert, Untitled setlist' })` | PASS |
| D03 | 48. Two setlists beyond 60 characters are still counted | "names the setlists up to 60 characters in all, and lists them apart beyond" at routes/catalog/song-page.core.test.ts:45, `toEqual({ kind: 'counted', setlists })` | PASS |
| D04 | 48 and 44. A long lone name on a phone | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state per process? | `git diff --stat` lists no service, repository or controller, and the diff adds no module-level value outside a test | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- No test renders `SongDetail` with an unnamed setlist. The text it passes was checked by reading `SongDetail.tsx:102` and both catalogues.

## Verdict: PASS
