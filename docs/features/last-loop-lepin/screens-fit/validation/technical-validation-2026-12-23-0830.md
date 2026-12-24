# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: f8ada45b26cb86e93859202026b30f73f1054bb7
- Run at: 2026-12-23T08:49:04Z
- Round: 2
- Reviewed: c4cc8aecfe236cc77d27e6589c14425004a50d9c
- Touched workspaces: @borso-app/last-loop-lepin (site only; its api is reviewed apart)

This round reads `git diff 27fad129..c4cc8aec -- apps/last-loop-lepin/site` and the diff of the spec. Beyond the fixes, those commits carry new claims in the spec (Names, 4, 5, 6, 20 and 26), so categories A and D hold a row for each.

5 browser claims routed to /visual-validation; out of scope for this report: no word broken on the position line up to ten stations, the next station in rust, the 188 px of the archived map, the card of a runner above the replay bar, and the wrapping of a file name once drawn.

`O/` is `apps/last-loop-lepin/site/src/components/organisms/`, `S/` is `apps/last-loop-lepin/site/src/`, and `T` is `S/screens-fit.test.tsx`. "Probe" means one line of code was changed to break the claim, the 1032 core tests under `site/` were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | Only the points around the runner show their name and time when the names have no room. The others keep both for screen readers | O/StationTimeline.tsx:37-41, 80-84 | `'screen-readers': 'sr-only'`, applied by `TEXT_CLASS_BY_REACH[reach]` to the name and now to the time | PASS |
| A02 | Names | The others keep a smaller mark and give their width to the names shown | O/StationTimeline.tsx:29, 66 | `'min-w-1 shrink-[9999] basis-2'` for the point, `aspect-square w-full max-w-3.5` for its mark | PASS |
| A03 | Names | Names are hidden only when they have no room side by side | O/station-timeline.core.ts:131-140 | `spare = lineCharacters - longestParts.reduce(…)`, then each name is wrapped in its longest word plus its share of the spare room | PASS |
| A04 | 4 | The card draws "Shotgun" as a title only on desktop | O/ShotgunCard.tsx:49 (outside this diff) | `home: 'max-lg:sr-only'` | PASS |
| A05 | 5 | The card holds the name, the position line, and the expected time and margin on one row. The next station is named nowhere else | O/RunnerFocusCard.tsx:96-129 | One `dl` in `grid-cols-[auto_minmax(0,1fr)]` with `live.focus.arrival` and `live.focus.margin`; the "Prochain" figure and `selectNextNode` are gone | PASS |
| A06 | 5 | A figure without a value is not drawn, none once the race is over | O/RunnerFocusCard.tsx:97-98 | `listPresent(focus.arrival).filter(() => !isRaceOver)` | PASS |
| A07 | 5 | An empty list is not drawn in "Coureurs" and "Fil" | O/RunnerList.tsx, O/RelayRanking.tsx, O/LiveFeed.tsx | `<Show when={shown.length > 0}>` or `searched.length > 0` around each list | PASS |
| A08 | 6 | The loop, the time to the top and the runners in the race take one line on a phone | S/routes/ArchivedRacePage.tsx:117, S/components/atoms/TickerFigure.tsx | `size="one-line-on-phone"`, which adds `max-lg:flex-row` | PASS |
| A09 | 6 | The last caption names a single finisher, and gives the count from two on | S/routes/archived-race.core.ts:289-296 | `if (finishers.length > 1)` returns `finish-many`, else `name: first.name` | PASS |
| A10 | 20 | A name stays at least 3 px off the border of its tile | O/PunchPanel.tsx:58 | `border-2 border-ink px-[3px] py-1` | PASS |
| A11 | 26 | The GPX field asks for a file in the language of the reader and shows the whole name of the chosen file, wrapped | S/components/molecules/GpxFileField.tsx:44-50, S/components/atoms/FileInput.tsx:28-33 | `chooseLabel={t('common.choose-file')}`, `<span className="min-w-0 break-words">{chosenFile}</span>` | PASS |
| A12 | 26 | So does the photo field of "Coureurs" | O/RunnerAdminPanel.tsx:144-145 | `chooseLabel={t('common.choose-file')}`, `chosenFile={photoFile?.name ?? null}` | PASS |

The commit message of 96a5451d says "A replay dragged to its end now ends". It holds: `selectSoughtInstant` (S/routes/replay-playback.core.ts:33) sends any instant past `endMs - REPLAY_SEEK_STEP_MS` to `endMs`, and the last stop of the cursor is always past it.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03. `/compte` and the sheet that punches a loop draw a name of more than 40 characters at 20 px | `9960a21f`, O/AccountMenu.tsx:49 and O/SelfPunchBodies.tsx:86, `long: 'text-[14px] lg:text-[20px]'`. `/confirmation` follows at O/ConfirmedBibCard.tsx:62 | PASS |
| R02 | D03. No test draws a name of more than 40 characters, so the smaller size can leave a screen unseen | Partly. `'5. writes a name of more than 40 characters smaller on %s'` at T:563 draws a 52 character name in six places, and `expect(longer.some((className) => !regular.includes(className))).toBe(true)` turned red in each of the six probes. The caption is held at T:735. Three places still lose the smaller size with 0 of 1032 red: the last punch beside the keys (O/PunchPanel.tsx:217), the chosen place (S/components/atoms/Select.tsx:31) and the position line (O/StationTimeline.tsx:73). Failing case: `selectNameSize(label)` replaced by `'regular'` in `Select` → a place of 75 characters is written at the regular size on the keypad, which has no list, and every test passes | FAIL (blocking) |
| R03 | D07. The test of the finisher's mark passes without the mark | `9960a21f`, T:597, `querySelector('svg')`. Probe: the icon removed from `StandingMark`, 1 red, that test | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 34 changed `.ts` and `.tsx` files of the site | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | only the word "any" in a test title | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | The changes of each source file against the `reviewer` bullets that apply to a site | No finding. The sizes are lookup records, `size` on `TickerFigure` is a variant string, and the blueprint text of `GpxFileField` matches its new code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 27fad1292643ae50f0afed4d67169f725a47a352 --coverage --reporter=verbose --maxWorkers=2` | 0. 23 files, 381 tests. Ran, among others: screens-fit, station-timeline.core, runner-focus.core, archived-race.core, replay-playback.core, i18n-parity.core, PunchPanel, CorrectionPanel | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: the api files this range changes are reviewed apart, by the brief | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 27fad1292643ae50f0afed4d67169f725a47a352 apps/last-loop-lepin/site/src` | 0. 418 mutants killed, 0 survived, in 5 files | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` of the site has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. Name and time hidden for the eye only, away from the runner | `'5. hides the time of a point whose name is hidden, for the eye only'` at T:628; `expect(time?.className).toContain('sr-only')`, `expect(time?.textContent).toMatch(/^\d\d:\d\d$/)` | PASS |
| D02 | Names. The others give their width | The same test; `expect(point?.className).not.toContain('grow basis-[min-content]')`. Probe on `NODE_CLASS_BY_REACH`: red | PASS |
| D03 | Names. Every name that has room is shown | `'names the six points of a course of four stations on a phone'` at O/station-timeline.core.test.ts:140; `toEqual(Array(6).fill('every-screen'))`, and the measured cases of `'measures %s'` below it | PASS |
| D04 | 4. "Shotgun" is a title only on desktop | `'4. says the place on every screen, and the title of the shotgun only beside no tab'` at T:464; `expect(title.className).toContain('max-lg:sr-only')` | PASS |
| D05 | 5. The expected time and margin, and the next station named once | `'5. says when the loop ends and the margin, and names the next station only once'` at T:667; `findAllByText('Col du Banchet')).toHaveLength(1)`, `getByText('10 min')` | PASS |
| D06 | 5. No figure without a value, none once the race is over | `'5. draws no figure without a value %s'` at T:704; `expect(within(card).queryAllByRole('term')).toEqual([])`. Probe on `isRaceOver`: red. The end of a replay is held at T:713 | PASS |
| D07 | 5. An empty list is not drawn | `'5. draws no list where no runner, team or event is found'` at T:751; `expect(listScrollers()).toEqual([])`. Probes on the runners, the relays, the feed and the followed strip: red each | PASS |
| D08 | 6. The three figures take one line on a phone | T:713; `expect(loop?.parentElement?.className).toContain('max-lg:flex-row')`. Probe: red | PASS |
| D09 | 6. The last caption names one finisher | `'names the one finisher at the end'` at S/routes/archived-race.core.test.ts:305; `caption: { key: 'archived-race.caption.finish', name: 'Alice', loop: 5 }` | PASS |
| D10 | 6. From two on, the count | `'counts the finishers when %i are left'` at S/routes/archived-race.core.test.ts:314, for 2 and 3; `toEqual({ key: 'archived-race.caption.finish-many', count, loop: 5 })` | PASS |
| D11 | 20. A name 3 px off the border of its tile | `'20. keeps a name off the border of its tile'` at T:1183; `expect(tile.className).toContain('px-[3px]')` | PASS |
| D12 | 26. The GPX field, in both languages, with the whole name | `'26. asks for a file and writes its whole name in the words of the app, in %s'` at T:1336; `expect(screen.getByText(choose)).toBeDefined()`, `expect(written?.textContent).toBe(…)`, `expect(written?.className).toContain('break-words')` | PASS |
| D13 | 26. The photo field of "Coureurs" asks in the language of the reader and shows the whole name | None. The two tests that pick a photo (T:1201 and T:1227) read the request sent and `files`, never the text drawn. Probes: `chosenFile={null}`, 0 of 1032 red; `chooseLabel="Choose File"`, 0 of 1032 red. Failing case: an organiser picks `chloe.png` and the field still reads "Choisir un fichier", as if nothing was chosen, and every test passes | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in the site's diff | Does it write to a database or keep shared state? | Every file read is under `site/`, and the diff adds no module-level `let`, `Map` or `Set`. The api is reviewed apart | PASS |

## Blocking findings

- R02 — The smaller size of a name of more than 40 characters is still untested in three places: the last punch beside the keys, the chosen place, and the position line. The code is right today. Fix size: test rows in one file.
- D13 — No test reads what the photo field of "Coureurs" shows. The code is right today, and the visual report of 07:59 saw it (row 21). Fix size: one test.

## Non-blocking findings

None.

## Notes

- Still open from round 1: does the 40 character rule bind `/recu`? It is behaviour 17, in scope, and has no list. `S/components/atoms/ReceiptRow.tsx` draws the holder at 15 px whatever the length. The fix covered `/confirmation`, the other half of that question, and no commit answers this one. The file is not in this diff, so it has no row.
- Does the rule bind the runners offered in the sheet of a relay (O/SelfPunchBodies.tsx:63)? They stay at one size. The spec lists that sheet as out of scope apart from the frame.
- The last visual report ends on FAIL for two rows, the hidden names with four stations and "1 Finishers". `c4cc8aec` changes the code of both after it, and no visual report has driven that code yet. Do six names shown at 375 px keep every word whole on the running app?

## Verdict: FAIL
