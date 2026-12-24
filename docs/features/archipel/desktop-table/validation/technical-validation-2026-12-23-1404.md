# Technical validation — Archipel has a real game table on a computer

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (the brief passes `none`)
- Branch: feat/archipel-desktop-table
- Base: a4751597a99781248c427dc5ffb70139b451c3fe
- Run at: 2026-12-23T14:06:29Z
- Round: 1
- Reviewed: 021e97eb1902a78c165dbf991412b2e5d7f55bc1
- Touched workspaces: @borso-app/archipel

8 use cases routed to /visual-validation; out of scope for this report. They are the category D rows marked as routed. Files are taken from the diff.

File names without a path are under `apps/archipel/site/src/components/organisms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours, intro | The wide table is the running game from 1024 px (`lg`) | `apps/archipel/site/src/lib/wide-table.hook.ts:3`, `apps/archipel/site/src/routes/GamePage.tsx:63` | `const WIDE_TABLE_QUERY = '(min-width: 64rem)';` and no `--breakpoint-lg` override in the site's CSS. Lobby and finished games return before `<GameScreen …/>` | PASS |
| A02 | 1 | Whole width, board left, 352 px column right | GameScreen.tsx:142, :153; TableSideColumn.tsx:35 | `lg:max-w-none lg:flex-row-reverse`; `lg:min-w-0 lg:flex-1 lg:flex-col`; `lg:w-88 lg:shrink-0` (88 x 0.25rem = 352 px) | PASS |
| A03 | 2 | One panel per opponent, stacked, phone order, every seat for a spectator, whole nickname | OpponentStrip.tsx:31, TableSideColumn.tsx:37, `../molecules/OpponentPanel.tsx:54` | `isStacked ? 1 : selectPanelsPerRow(…)`; `isSpectating ? panels : listOpponentPanels(panels, own)`; `truncate` around `isNameWhole ? name : shortenNickname(name)` | PASS |
| A04 | 3 | Seat detail opens under the panels and closes the same ways | OpponentStrip.tsx:35-36, :63-66 | `<DismissLayer tone="light" reach="screen" onDismiss={() => onToggle(opened.seat)} />`; `absolute inset-x-0 top-full z-30` | PASS |
| A05 | 4 | Log always open, same filters and reactions tab, no close button, scrolls inside itself | TableSideColumn.tsx:45-57, LogView.tsx:65, :72-75 | `onDismiss={null}`; `{onDismiss === null ? null : (`; `overflow-y-auto` with `min-h-0 flex-1` | PASS |
| A06 | 4 | "A refused action shows there with its sentence" | LogView.tsx:89, `apps/archipel/site/src/lib/log-entries.core.ts:263`, `:268` | `filterLog(entries, filter)` keeps `entry.filter === filter`, and a refusal carries `filter: null`. **Failing case:** at 1024 px, press the dice filter of the open log, then confirm a settlement the server refuses with `wrong-phase`. The log shows no refusal and no sentence. A temporary probe, the test at wide-table.test.tsx:228 plus `press(translateLog('filter.dice'), getOpenLog())`, failed with `expected '' to contain 'Not the right moment.'`. The trades, builds and reactions tabs take the same path. The phone's strip shows the sentence whatever the filter, through `selectLogBarEntry`, and this layout removes that strip. The board's own refusal mark carries the sentence only as an `aria-label` (BoardStage.tsx), so no visible sentence is left | FAIL (blocking) |
| A07 | 5 | Barbarian track between the panels and the log | TableSideColumn.tsx:44 | `{barbarians === null ? null : <BarbarianTrack barbarians={barbarians} />}` between `OpponentStrip` and the log `section` | PASS |
| A08 | 6 | Hand and build tiles, or their replacement, share a row, improvement row above | GameScreen.tsx:222-274 | `<ImprovementRow …/>`, then `lg:flex lg:shrink-0 lg:items-end` holding `HandRow` then `GameBottomRow`, whose `mode` picks the replacement | PASS |
| A09 | 7 | Log strip gone, skip, cancel and reactions at the right end of the hand's row | GameScreen.tsx:104, :275-285 | `const isDockShown = !isWide \|\| dock !== 'log';`; `{isWide ? (… <DockButtons` as the last child of the row | PASS |
| A10 | 8 | Confirm bar and trade tray on their own line between board and hand, rush offer above the board | GameScreen.tsx:154, :164, :188 | Column order is `RushOfferBar`, `BoardStage`, `GameDock`, then the hand's row | PASS |
| A11 | 9 | Crossing 1024 px switches at once and keeps draft, build and pending action | GameScreen.tsx:59-64, wide-table.hook.ts:22 | `useSyncExternalStore(subscribeToWideTable, isWindowWide)`. The three states live in `GameScreen`, which stays mounted | PASS |
| A12 | 10 | The page never scrolls | GameScreen.tsx:142, :153; TableSideColumn.tsx:35 | `h-full`, `lg:min-h-0`; the surface is `fixed inset-0` (AppShell.tsx:72). The measure at three sizes is D16 | PASS |
| A13 | 11 | Nothing changes below 1024 px | GameScreen.tsx:153, :225-240; TableSideColumn.tsx:35 | New wrappers are `contents` below `lg`, every other new class is `lg:`, and `isWide` false keeps `GameDock` with its strip | PASS |
| A14 | 12 | Sheets centred, at most 512 px, from 1024 px, everywhere | `../atoms/SheetPanel.tsx:28` | `lg:mx-auto lg:w-full lg:max-w-lg` on the one shared sheet | PASS |
| A15 | Decisions, 1 | Menu keeps its log button, which opens the same sheet | GameSheets.tsx:95 | `<LogSheet` unchanged, now drawing the shared `LogView` | PASS |
| A16 | Decisions, 2 | Reactions button always in the hand's row | GameScreen.tsx:275-283 | `{isWide ? (` with no condition on `dock` | PASS |
| A17 | Decisions, 3 | No rule, route or visible text added | diff | `git diff … --name-only -- apps/archipel/api apps/archipel/domain apps/archipel/site/src/i18n` prints nothing | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the organisms and `wide-table*` files, `LogLine`, `OpponentPanel` and `SheetPanel` read by eye | Only `import * as` lines and test titles | PASS |
| B03 | Standards checklist | Changed source files and the changed `VOCABULARY.md` entry read against every `reviewer` bullet; blueprints `hook-external-store`, `organism-presentational`, `organism-query-owning` and `test-jsdom-gap-stub` printed | No finding on a bullet. The *Wide table* entry matches the code | PASS |
| B04 | Typecheck | `pnpm --filter @borso-app/archipel run typecheck` | No error printed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed a4751597a99781248c427dc5ffb70139b451c3fe --coverage --reporter=verbose` | 0. 19 files, 183 tests, among them `wide-table.test.tsx`, `wide-table.hook.test.tsx` and `GameScreen.test.tsx` | PASS |
| C02 | @borso-app/archipel | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` | not run: no `.core`, `.utils` or `.adapter` file changed | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | `find` over the workspace lists none without | PASS |

## D. Test coverage of spec

Unless said otherwise, tests are in `wide-table.test.tsx`, under `describe('GameScreen on a wide window')`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Intro: wide from 1024 px, phone at 1023 px | `reads a window of %i px as %s on the first render`, `apps/archipel/site/src/lib/wide-table.hook.test.tsx:49`; `expect(readProbe()).toBe(layout)` :52 | PASS |
| D02 | 1: whole width, 352 px right column, board takes the rest | routed to /visual-validation | routed to /visual-validation |
| D03 | 2: one panel per opponent, stacked, in order, whole nickname | `stacks one panel per opponent in seat order, each with its whole nickname` :174; `toEqual(['1', '2', '3'])` :176, `toContain(LONG_NICKNAME)` :178, `repeat(1, …)` :179 | PASS |
| D04 | 2: a spectator sees every seat | `stacks every seat for a spectator, …` :182; `toEqual(['0', '1', '2', '3'])` :184 | PASS |
| D05 | 2: ellipsis only when the panel is too narrow | routed to /visual-validation | routed to /visual-validation |
| D06 | 3: detail opens between panels and log, closes the same ways | `opens the seat detail between the panels and the log, and closes it by the panel, the layer and Escape` :190; :205 and `toBeNull()` :207 | PASS |
| D07 | 3: detail drawn inside the right column | routed to /visual-validation | routed to /visual-validation |
| D08 | 4: log open, filters, reactions tab, no close button | `keeps the log open with its filters and its reactions tab, and no way to close it` :211; `expect(names).toEqual([…])` :217, one `li` :225 | PASS |
| D09 | 4: log scrolls inside itself | routed to /visual-validation | routed to /visual-validation |
| D10 | 4: a refused action shows with its sentence | `writes a refused action in the open log with its sentence` :228; :238. It covers the "all" filter only. The missing case is A06, and its fix needs the test | PASS |
| D11 | 5: barbarian track between panels and log | `sets the barbarian track of a cities game between the panels and the log` :243; :250 | PASS |
| D12 | 6: hand, tiles and buttons in one row, improvement row above | `shares one row between the hand, the build tiles and the buttons, under the improvement row` :253; :259-263 | PASS |
| D13 | 6: whatever replaces the build tiles takes the same place | **structural:** GameScreen.tsx:241 renders `GameBottomRow` in that slot for every `mode` | PASS |
| D14 | 7: strip gone, skip and cancel stay in the hand's row | `drops the log strip and keeps the skip button in the row of the hand` :266, :275-277; `cancels a card aimed at the board from the row of the hand` :280, :287 | PASS |
| D15 | 8: confirm bar and trade tray between board and hand, rush offer above the board | `sets the confirm bar between the board and the hand, …` :301, :310; `sets a received offer between the board and the hand` :314, :321; `keeps a rush offer above the board` :324, :343 | PASS |
| D16 | 10: no page scroll at three sizes in three kinds of game | routed to /visual-validation | routed to /visual-validation |
| D17 | 9: the layout switches at once | `follows the window across 1024 px in both directions`, `apps/archipel/site/src/lib/wide-table.hook.test.tsx:55`; :59, :61 | PASS |
| D18 | 9: the trade draft is kept | `keeps the trade draft when the window crosses 1024 px both ways` :356; :367 | PASS |
| D19 | 9: the chosen build and the pending action are kept | `keeps the chosen build, then the pending action, …` :371; :376, :381 | PASS |
| D20 | 11: same order and same log strip below 1024 px | `keeps the phone below 1024 px, with its log strip, its short names and its rows of panels` :385; :388-404 | PASS |
| D21 | 11: same sizes below 1024 px | routed to /visual-validation | routed to /visual-validation |
| D22 | 12: game sheets centred, at most 512 px | routed to /visual-validation | routed to /visual-validation |
| D23 | 12: sheets of the lobby and other screens follow | routed to /visual-validation | routed to /visual-validation |
| D24 | Decisions: the menu's log button opens the sheet | `opens the same log sheet from the menu` :346; :351-353 | PASS |
| D25 | Decisions: reactions button present even while a confirm bar or a trade tray is shown | None found. **Failing case:** changing GameScreen.tsx:275 to `{isWide && dock === 'log' ? (` removes the button beside a confirm bar, and all 53 tests of `wide-table.test.tsx` and `GameScreen.test.tsx` still pass (run). The shipped code is right: a temporary probe found the button beside the confirm bar | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep module-level state? | No `api/` or `domain/` file in the diff. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let \|insert\(\|update\(\|delete\(\|transaction\('` on the new files matches only `listeners.delete(listener)` in `wide-table.test-utils.ts:24` | PASS |

## Blocking findings

- A06 — On the wide table, a refused action shows no sentence while the log is on the dice, trades, builds or reactions tab, and the strip that used to show it is gone.

## Non-blocking findings

- D25 — No test fails if the reactions button disappears beside a confirm bar or a trade tray.

## Notes

- The open log scrolls inside itself. When a player has scrolled down to older lines, does a new refusal at the top stay out of view? jsdom has no layout, so this was not tested. The fix of A06 could cover both cases.
- jsdom 31.1.0 implements `matchMedia` and answers for a 1024 px window. Is the `typeof window.matchMedia === 'function'` guard at wide-table.hook.ts:7, with its test, still needed, and does `@FollowsBlueprint test-jsdom-gap-stub` fit a stub of an API jsdom has? No standard bullet covers it.
- `board-work.test.tsx` does not stub the window width, so per that jsdom default its `GameScreen` cases should now run on the wide table and no longer on the phone. Is that the layout its board-cost counts should guard? They pass.

## Verdict: FAIL
