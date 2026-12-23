# Technical validation — Archipel has a real game table on a computer

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: feat/archipel-desktop-table
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T15:20:42Z
- Round: 2
- Reviewed: 5f2c2afb68606a4628edb33199ae8b382cdd9dd0
- Touched workspaces: @borso-app/archipel

This round reads only `021e97eb1902a78c165dbf991412b2e5d7f55bc1..HEAD`. Categories A and D cover the spec sentences that range added or changed. No commit message in the range dismisses a round-1 finding.

3 use cases routed to /visual-validation; out of scope for this report. They are the category D rows marked as routed.

File names without a path are under `apps/archipel/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The right column is 352 px, and 288 px on a window narrower than 1280 px | TableSideColumn.tsx:36 | `lg:w-72 … xl:w-88`, which is 288 px from 1024 px and 352 px from 1280 px. No `--breakpoint` override in the site's CSS | PASS |
| A02 | 4 | While the phone's strip would show a refusal, it stays above the list, whatever the filter and the scroll | GameScreen.tsx:148, LogView.tsx:89 | `pinned={lastRefusal === null ? null : projectRefusalEntry(lastRefusal)}`, the same `lastRefusal` the strip reads through `selectLogBarEntry`. `{pinned === null ? null : renderEntry(pinned)}` is outside the scrolling `<ol>` and reads no filter | PASS |
| A03 | 4 | The list does not repeat it | LogView.tsx:108 | `.filter((entry) => entry.key !== pinned?.key)` | PASS |
| A04 | 13 | The trade tray shows every card of an offer, commodities included, on both lines, at every width | TradeTray.tsx:34-35, `apps/archipel/site/src/lib/trade-draft.core.ts:103-111` | `listTrayCards(given)` and `listTrayCards(received, offered)`; `HAND_CARDS.map(…)` then `.filter((tray) => tray.isHeld \|\| offered?.includes(tray.card) === true)`. No width condition | PASS |
| A05 | 11 | Below 1024 px nothing changes, apart from behaviour 13 | TableSideColumn.tsx:36, `../molecules/BuildTile.tsx:44`, `../molecules/LogLine.tsx:49` | New classes outside the tray are `lg:`, `lg:max-xl:` or `xl:`. `LogSheet` passes `pinned={null}`, so the phone's log sheet is unchanged | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06 (blocking): no refusal sentence under the dice, trades, builds or reactions tab | `5f2c2afb6` LogView.tsx:89, GameScreen.tsx:148. The failing case is now the test at wide-table.test.tsx:252, run under all five tabs, and it passes | PASS |
| R02 | D25 (non-blocking): no test on the reactions button beside a confirm bar or a trade tray | `5f2c2afb6` wide-table.test.tsx:347 and :355. With GameScreen.tsx:275 changed to `{isWide && dock === 'log' ? (`, both tests fail and the other 22 pass (run, then restored) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 14 changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the same files | Only `import * as` lines, a test title and `expect.any(Number)` | PASS |
| B03 | Standards checklist | The fix's source files read against the `reviewer` bullets | No finding | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 021e97eb1902a78c165dbf991412b2e5d7f55bc1 --coverage --reporter=verbose` | 0. 19 files, 278 tests, among them `wide-table.test.tsx`, `GameDock.test.tsx`, `TradeTray.test.tsx`, `board-work.test.tsx` and `trade-draft.core.test.ts` | PASS |
| C02 | @borso-app/archipel | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 021e97eb1902a78c165dbf991412b2e5d7f55bc1 apps/archipel` | 0. `trade-draft.core.ts`: 100 mutants killed, 0 survived | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | `find` over the workspace lists none without | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: 352 px column, 288 px below 1280 px | routed to /visual-validation | routed to /visual-validation |
| D02 | 1: the build tiles of a sea and cities game hold their icon and number | routed to /visual-validation | routed to /visual-validation |
| D03 | 4: a live refusal shows above the list, whatever the filter | `writes a refused action once, above the list, under the tab %s`, wide-table.test.tsx:252; `expect(getOpenLog().textContent.split(sentence)).toHaveLength(2)` :259 | PASS |
| D04 | 4: it stays there whatever the scroll | **structural:** LogView.tsx:89 renders it before the `<ol>`, the only element with `overflow-y-auto` | PASS |
| D05 | 4: the list does not repeat it | Same test; `expect(list.textContent).not.toContain(sentence)` :260 | PASS |
| D06 | 4: it is pinned only while the phone's strip would show it | `moves a refused action into the whole list once the time of the strip is over`, wide-table.test.tsx:263; `expect(select('section ol').textContent).toContain(sentence)` :272, one occurrence :273 | PASS |
| D07 | 13: an own offer shows its commodities on both lines | `shows the commodities of an own offer on both lines`, GameDock.test.tsx:209; `toEqual(['wood', 'paper'])` :211, `toEqual(['wheat', 'cloth', 'coin'])` :212 | PASS |
| D08 | 13: a received offer shows its commodities on both lines | `shows the commodities of an offer from another seat on both lines`, GameDock.test.tsx:215; :217-218 | PASS |
| D09 | 13: a draft and a counter show the commodities given | `shows the commodities given in a %s, …`, GameDock.test.tsx:222; `toEqual(['wood', 'paper'])` :226 | PASS |
| D10 | 13: the cards of the tray are visible at every width | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or keep module-level state? | `git diff 021e97eb1902a78c165dbf991412b2e5d7f55bc1..HEAD --stat` lists no `api/` or `domain/` file, and the diff adds no module-level variable outside tests | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The spec does not name two changes of the fix. From 1024 px, the gains of a roll wrap inside a log line (`../molecules/LogLine.tsx:49`). From 1024 to 1279 px, a build tile drops the gap between its icon and its number (`../molecules/BuildTile.tsx:44`). Both are layout, for `/visual-validation` to judge.
- The tray's cards now wrap to a second line where they used to shrink, on the phone too (TradeTray.tsx). Does a cities draft asking for eight cards still leave the board enough height at 375 px? jsdom has no layout, so this was not tested.

## Verdict: PASS
