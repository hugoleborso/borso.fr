# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: a4751597a99781248c427dc5ffb70139b451c3fe (`origin/main`, also the merge base)
- Run at: 2026-12-23T15:54:06Z
- Round: 2, against [the 15:16 report](technical-validation-2026-12-23-1516.md)
- Reviewed: 411845c462166a3b138bad1c8a09b7fccb578100
- Touched workspaces: @borso-app/pragma (`site` only)

This report reads `git diff 5f37bbb2823043a665a83600dedd6d317624e7e8..411845c4` under `apps/pragma/site`, and the same range of the spec. No merge sits in that range. The diff carries new scope (behaviour 48, the 768 px limit of behaviour 33, the message of the inspiration sheet), so those files get their own rows.

**Out of scope, by the brief.** Refusals that come after their sheet closed or beside another item (A05 to A08 and D07 of the previous report). Behaviour 46 now gives them to `claude/pensive-gates-gch1fz`, so they get no finding here.

3 claims routed to /visual-validation; out of scope for this report. They are the fit of the setlist line above the record button at 375 px, the fit of practice mode at 1280 x 720 with the install banner, and the drawn place of the inspiration message. I measured none of them in a browser.

Paths are relative to `apps/pragma/site/src/`, and `organisms/` and `molecules/` stand for their folder under `components/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 48 | The Info tab names up to three setlists | routes/catalog/song-page.core.ts:33, molecules/SongSetlistsLine.tsx:22 | `if (holding.length > MAX_SETLISTS_WRITTEN_ON_THE_PAGE)` with the constant at 3, then `{t(line.messageKey, { names: line.names })}` | PASS |
| A02 | 48 | From the fourth on it says how many | molecules/SongSetlistsLine.tsx:34 | `{t('catalog.inManySetlists', { total: line.setlists.length })}`, "Dans {{total}} setlists" in French and "In {{total}} setlists" in English | PASS |
| A03 | 48 | A tap opens a sheet that lists them all by name | molecules/SongSetlistsLine.tsx:43 | `{line.setlists.map((setlist) => (<li key={setlist.id} … break-words">{setlist.name}</li>))}`, no clamp, in one `ul` | PASS |
| A04 | 48 | The line is on the Info tab | organisms/SongDetail.tsx:167 | `<SongSetlistsLine line={setlistsLine} />` | PASS |
| A05 | 33 | Under 768 px high the two notes stand side by side, on one line each | organisms/PracticeCurrentSong.tsx:27, molecules/ReadableText.tsx:20 | `[@media(height<48rem)]:grid … auto-cols-fr … grid-flow-col` and `line-clamp-2 [@media(height<48rem)]:line-clamp-1`. Both use the same limit | PASS |
| A06 | 46 | The refusal of an inspiration stands in the open sheet, near its button, once | organisms/InspirationForm.tsx:117 and :125 | `const failureKey = refusal === null ? saveFailureKey : INSPIRATION_FORM_REFUSAL_KEY[refusal];` passed as `failure`, which `Sheet` draws between the body and the footer | PASS |

## Round-1 findings (round 2 only)

| # | Previous row | Fixed or dismissed by | Verdict |
|---|---|---|---|
| R01 | C03, the task sheet's hook had no test | `34e753bce` organisms/task-sheet.hook.test.tsx. `task-sheet.hook.ts` goes from 0 to 51 of 51 mutants killed, none without coverage | PASS |
| R02 | A05 to A08 and D07 | Dismissed by `c326e212f`, which names `claude/pensive-gates-gch1fz`. Checked on that branch, fetched at `74596395e`: behaviour 8 of `december-quality-pass/spec/spec.md` says "One place says it for every screen", "visible over an open sheet, and after the sheet is closed". The reason holds. The work is specified there. I did not check that it is built | PASS |
| R03 | B03, a generic text keyed after the gear screen | Dismissed by the brief. Checked: that branch holds `common.writeFailed` in both catalogues (`en.json:271`, `fr.json:271`) | PASS |
| R04 | D06, nothing tests that reopening clears the last refusal | Dismissed by the brief. The task sheet is now held, by "says a refused creation in the open sheet, and forgets it once another task opens" at task-sheet.hook.test.tsx:125. The bars, members, setlist, instruments, improvements and outreach openers still have no such test, and that branch replaces the text they clear | PASS |
| R05 | A09, a refused energy is lost when a capo saved right after it is accepted | Dismissed by the brief for the same reason as R02, but the text of behaviour 46 does not exclude it: the sheet of that save is still open. `updateEntry.mutate(…, { onError })` and `updateEntry.mutateAsync` still share one observer at organisms/SetlistEditor.tsx:172 and :197. **Failing case:** in one setlist entry sheet, change the energy, type a capo while that write is on its way, the energy is refused and the capo accepted. No message is drawn. Read this time, probed in the previous round | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed `.ts` and `.tsx` files | exit 0 | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | No match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The changed source files read against each | No finding. `SetlistsLine` is a union on `kind`, `catalog.inManySetlists` names its screen and element, and `SongSetlistsLine` follows `molecule-local-state` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 5f37bbb2823043a665a83600dedd6d317624e7e8 --coverage --reporter=verbose --maxWorkers=1` | 0. 100 files, 712 tests, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | not run |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 5f37bbb2823043a665a83600dedd6d317624e7e8 apps/pragma/site` | 0. `task-sheet.hook.ts` 51 of 51 killed, `song-page.core.ts` 23 of 23 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` of the diff has a sibling test | The diff touches none, and the previous report found none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 48. Up to three setlists are named | "names up to three setlists on the page" at SongSetlistsLine.test.tsx:17, `expect(screen.getByText('In Short set, Bars, Wedding')).toBeTruthy()` | PASS |
| D02 | 48. The limit sits between three and four | "names three setlists, and lists them apart from the fourth on" at song-page.core.test.ts:35, `toEqual({ kind: 'counted', setlists })` | PASS |
| D03 | 48. From the fourth on, the count | "counts more than three, and names them all in a sheet on a tap" at SongSetlistsLine.test.tsx:23, `getByRole('button', { name: 'In 4 setlists' })` | PASS |
| D04 | 48. The sheet lists them all by name | Same test, `toEqual(['Main set', 'Short set', 'Bars', 'Wedding'])` on its list items | PASS |
| D05 | 33. One line each under 768 px | "gives up a line of each note on a short screen before the takes lose their row" at PracticeModePage.test.tsx:158, `contains('[@media(height<48rem)]:line-clamp-1')` | PASS |
| D06 | 33. Side by side under 768 px | "puts the two notes side by side on a short screen, so the next song keeps its lines" at PracticeModePage.test.tsx:176, `contains('[@media(height<48rem)]:grid-flow-col')` | PASS |
| D07 | 46. The message of a refused inspiration is out of what scrolls | "keeps the message of a refused save out of the part that scrolls" at InspirationForm.test.tsx:121, `expect(message.closest('[data-sheet-body]')).toBeNull()`. The old place was in that body, so it would fail this line | PASS |
| D08 | 46. A refused task says so in its open sheet, not on the page | "says a refused creation in the open sheet, …" at task-sheet.hook.test.tsx:125, `expect(result.current.sheetFailure).toBe(FAILURE)` and `expect(result.current.pageFailure).toBeNull()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state per process? | It touches no service, repository or controller, and adds no module-level `Map`, `Set` or `let`. Its one new module constant is `MAX_SETLISTS_WRITTEN_ON_THE_PAGE` | PASS |

## Blocking findings

None.

## Non-blocking findings

- R05 — a refused energy is lost when a capo saved right after it is accepted, while the sheet of that save is still open.

## Notes

- Behaviour 48 says "on one line of text". `SongSetlistsLine` lets the names wrap, so three names of 60 characters take several lines at 375 px. That keeps the names whole, as behaviour 44 asks. Does "one line of text" mean one sentence?
- By reading, the energy save of `claude/pensive-gates-gch1fz` still passes its `onError` to `mutate` beside a `mutateAsync` (its SetlistEditor.tsx:161 and :190). R05 would then survive there until its single notice replaces that callback. Does that session know this case?

## Verdict: PASS
