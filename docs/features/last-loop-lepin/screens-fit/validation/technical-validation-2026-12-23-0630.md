# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: f8ada45b26cb86e93859202026b30f73f1054bb7
- Run at: 2026-12-23T06:37:06Z
- Round: 1
- Reviewed: 27fad1292643ae50f0afed4d67169f725a47a352
- Touched workspaces: @borso-app/last-loop-lepin (site only)

This report reads only `git diff f8ada45b...27fad129 -- apps/last-loop-lepin`. The rest passed the [earlier review](./technical-validation-2026-12-23-0512.md), so categories A and D hold the claims this diff touches and the sentences the spec gained since the base. 4 browser claims routed to /visual-validation; out of scope for this report: where a name breaks once drawn, that the names have room on the position line, the 148 px of the archived map, and the fit of each screen with the longest names.

`O/` is `apps/last-loop-lepin/site/src/components/organisms/`, `S/` is `apps/last-loop-lepin/site/src/`, and `T` is `S/screens-fit.test.tsx`. "Probe" means the code was changed to break the claim, the whole core suite was run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | The name of a runner, a team or a station, a caption and a note are never cut | every changed component | `grep -E 'truncate\|line-clamp\|text-ellipsis\|text-overflow'` on the site's components prints nothing. The `whitespace-nowrap` and `overflow-hidden` left are on fixed texts, the edition title, the Google button, avatars and thumbnails | PASS |
| A02 | Names | What stands beside a name gives way | O/CorrectionPanel.tsx:131, O/BibKeypad.tsx | `min-w-0 break-words text-left` beside a `shrink-0` count; the name cell of the keypad is now `min-w-0 flex-1` and the typed bib `flex-none` | PASS |
| A03 | Names | A name of more than 40 characters is written smaller where the screen has no list to scroll | O/AccountMenu.tsx:40, O/SelfPunchBodies.tsx:77 | `<div className="break-words text-[20px] leading-tight font-bold">` whatever the length. Failing case: `/compte`, tab "Compte", signed in as an account named "Maximilienne-Alexandrine de Montgolfier-Rochechouart" (52 characters, the limit is 80) → the name is drawn at 20 px, the size of "Alice". The sheet that punches a solo loop does the same at 20 px (limit 120). Neither has a list. The diff edits both lines and applies `selectNameSize` in RunnerFocusCard, RunnerProfileHeader, BibKeypad, UndoBar, StationTimeline and Select only | FAIL (blocking) |
| A04 | Names | On the position line, without room, only the stations around the runner show their name. The others keep their mark, and their name for screen readers | O/station-timeline.core.ts:149, O/StationTimeline.tsx:36-39 | `const isAroundRunner = index === lastPassedIndex \|\| index === lastPassedIndex + 1;` and `'screen-readers': 'sr-only'`. The dot is drawn for every node | PASS |
| A05 | 5 | On the profile, a runner past the expected end stays on its end | O/elevation-pastilles.core.ts:56 | `centerX: Math.min(WHOLE_LOOP_FRACTION, computed.fraction) * viewBoxWidth`. `yAt` already clamps its fraction | PASS |
| A06 | 5 | In the lists, a finisher shows a mark and the loop, and a screen reader hears "Finisher · B5" | S/components/molecules/StandingMark.tsx:26-32 | `<Icon name="check-circle" …>`, `<span aria-hidden="true">{t('common.loop-short', …)}</span>`, `<span className="sr-only">{label}</span>`. Used by RunnerList, RelayRanking, FollowSheet and ArchivedEditionCard | PASS |
| A07 | 5 | The credit of the map is folded behind its button | O/CreditedMapFrame.tsx (unchanged since the base) | Passed as D13 of the earlier review; the spec now names it | PASS |
| A08 | 6 | The caption has its own row on a phone. Past two finishers it gives their count | O/ReplayBar.tsx:75, S/routes/archived-race.core.ts:286 | `col-span-3 m-0 min-h-[30px] break-words`; `if (finishers.length > MOST_NAMED_FINISHERS)` with the constant at 2 | PASS |
| A09 | 16 | On the waiting list, the ticket says only the rank | S/routes/PaymentPage.tsx:140 | `t('payment.waitlist-rank')` is "Rang" / "Rank", beside the position | PASS |
| A10 | 20 | The loop just punched stays whole beside the name | S/components/atoms/UndoBar.tsx:32 | `mr-1.5 inline-block font-mono tabular-nums` around the loop, the name in its own span | PASS |
| A11 | 20 | The prompt that ends the race waits until no relay team runs | S/routes/AdminPage.tsx:84-88 (unchanged since the base) | `countStandingRunners(rankedWithRelays)` | PASS |
| A12 | 26 | A started edition says its state in the language of the reader | O/StartedEditionCard.tsx:72 | `status: t(STATUS_KEY_BY_STATUS[edition.status])`, with "en préparation", "en course", "terminée" in `fr.json` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file of the app | exit 0 | PASS |
| B02 | No `any`, no type assertion | `grep -nP` on the same files | only the word "any" in a test title, and "as" inside texts | PASS |
| B03 | Types | `pnpm --filter @borso-app/last-loop-lepin run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | The changed source files, the new `StandingMark` and `name-size.utils` included, against the bullets that apply to a site | No finding. The variants are lookup records, and `StandingMark` replaces three copies of one key table | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed f8ada45b26cb86e93859202026b30f73f1054bb7 --coverage --reporter=verbose --maxWorkers=2` | 0. 17 files, 210 tests. Ran: screens-fit (59 tests), station-timeline.core, elevation-pastilles.core, archived-race.core, name-size.utils, PunchPanel, ArchivedEditionCard, i18n-parity.core | PASS |
| C02 | @borso-app/last-loop-lepin | `test:e2e` | not run: no `api/` or `domain/` file changed | PASS |
| C03 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh f8ada45b26cb86e93859202026b30f73f1054bb7 apps/last-loop-lepin` | 0. 294 mutants killed, 0 survived, in 4 files | PASS |
| C04 | @borso-app/last-loop-lepin | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names. Never cut | `'5. cuts no name in any component'` at T:490; `expect(cutting).toEqual([])` over the source of every component | PASS |
| D02 | Names. Whole in the runner list and in the follow sheet | `'5. writes a name whole and keeps the fact beside it whole'` at T:472; `expect(listCutTexts()).toEqual([])` | PASS |
| D03 | Names. More than 40 characters is written smaller on a screen with no list | Only `selectNameSize` is tested (S/lib/name-size.utils.test.ts:10). No test draws such a name: `LONG_NAME` in T is 40 characters, so it takes the regular size. Probe: `selectNameSize` made to answer `'regular'` for every real name, 1 of 1792 red, the unit test itself. A screen that stops using the smaller size passes every test, as A03 does | FAIL (blocking) |
| D04 | Names. The position line keeps the names around the runner, the others for screen readers | `'5. names the stations around the runner on the position line'` at T:523; `expect(next.className).not.toContain('sr-only')`, `expect(screen.getByText(LONG_STATION).className).toContain('sr-only')`. The rule itself at O/station-timeline.core.test.ts:143 and 165 | PASS |
| D05 | 5. A runner past the expected end stays on the end of the profile | O/elevation-pastilles.core.test.ts:166; `expect(pastilles[0]?.centerX).toBe(VIEWBOX_WIDTH)` | PASS |
| D06 | 5. A finisher shows the loop, and a screen reader hears "Finisher · B5" | `'5. marks a finisher with the loop, and says the word to a screen reader'` at T:504; `expect(spoken?.className).toContain('sr-only')`, `expect(screen.getAllByText('B5')[0]?.getAttribute('aria-hidden')).toBe('true')` | PASS |
| D07 | 5. A finisher shows a mark | The same test looks for it with `querySelector('[aria-hidden] , svg')`, which the `aria-hidden` "B5" beside it already satisfies. Probe: the icon removed from `StandingMark`, 0 of 1792 red. Failing case: a finisher drawn as a bare "B5", the text of a runner still racing, passes | FAIL (blocking) |
| D08 | 5. The credit of the map is folded | O/CourseMap.test.tsx:46; `expect(frame?.getAttribute('data-credit')).toBe('folded')` | PASS |
| D09 | 6. The last caption counts the finishers past two | S/routes/archived-race.core.test.ts:339; `toEqual({ key: 'archived-race.caption.finish-many', count: 3, loop: 5 })` | PASS |
| D10 | 16. The ticket of the waiting list says only the rank | T:815; `expect(rank.parentElement?.textContent).toBe('Rang1')` | PASS |
| D11 | 20. The prompt waits for the relay teams | `'20. does not offer to finish the race while a relay team still runs'` at T:885; probed in the earlier review, D11 | PASS |
| D12 | 20. The loop just punched stays whole beside the name | T:908; `expect(loop.parentElement?.className).toContain('inline-block')`, `expect(bar?.textContent).toContain(LONG_NAME)` | PASS |
| D13 | 20. The chosen place is shown whole | T:921; `expect(place.parentElement?.firstElementChild?.textContent).toBe('Col du Banchet')` | PASS |
| D14 | 26. The state of the edition in the reader's language | T:1103; `getByText('Last Loop Lépin 2027 · terminée')`, and the three English words | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep shared state? | `git diff --name-status` on `apps/last-loop-lepin` lists only files under `site/`, and no module-level `let`, `Map` or `Set` is added | PASS |

## Blocking findings

- A03 — `/compte` and the sheet that punches a loop draw a name of more than 40 characters at the regular 20 px, where the spec asks for a smaller one. Fix size: two files.
- D03 — No test draws a name of more than 40 characters, so the smaller size can leave any screen unseen.
- D07 — The test of the finisher's mark passes without the mark. Fix size: one line, look for the `svg` alone.

## Non-blocking findings

None.

## Notes

- Does the 40-character rule also bind `/confirmation` (O/ConfirmedBibCard.tsx:53, 20 px) and the holder on `/recu` (S/components/atoms/ReceiptRow.tsx, 15 px)? Neither has a list. The spec puts `/confirmation` out of scope apart from the frame, so A03 does not count them.
- The spec does not name the drawn label that now covers the native place `select` (S/components/atoms/Select.tsx). The `combobox` role it asks for stays.
- Measured in Chromium with the site's font, at the size of the punch tiles, "Maximilienne" is 55 px wide and "Rochechouart" 57 px. The tile leaves 63 px at 375 px wide (computed from its classes), so these words do not break inside.

## Verdict: FAIL
