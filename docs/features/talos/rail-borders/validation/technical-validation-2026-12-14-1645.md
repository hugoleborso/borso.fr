# Technical validation — The meander line and its cards stay inside their borders

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/talos-rail-borders
- Base: 41047dfba3924c527d732a4bc9291d214e09ac82
- Run at: 2026-12-14T16:45:00Z
- Round: 1
- Reviewed: ddc9d5c034da5724dc96a163d19ce2b4e5a7e3b6
- Touched workspaces: @borso-app/talos (site only)

The spec is in the short form (title, measurements, *Behaviours* B1 to B7, *Out of scope*). Categories A and D are built from its bullets, and the files come from the diff. No pure deferral to skip. `git rev-list --merges <base>..HEAD` printed nothing, so the diff holds only the feature's commits.

7 use cases routed to /visual-validation; out of scope for this report: B1 (border whole, corners rounded, nothing painted outside), the pixel end of the line at the last station (B2), the turn lying on the separator and covering it (B3), the separator drawn under a continuous line from edge to edge (B4), no separator under the last row (B5), swipe colour inside the row and the card (B6), and one visually continuous line through todos and commitments (B7).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | Each card holding rows keeps its rounded border whole, nothing painted outside it | apps/talos/site/src/components/organisms/DayTodos.tsx:37, TodoMoments.tsx:39, TodoTopics.tsx:64, WeekLoadPanel.tsx:52 | `<Card padding="none" className="overflow-hidden">` on all four cards; `cardVariants` base is `rounded-lg` (atoms/card.variants.ts:5), so the rows' square `bg-surface` is clipped to the radius | PASS |
| A02 | B1, B6 | Row content keeps its 4 px gutter after the card lost `px-1` | DayTodos.tsx:38, TodoMoments.tsx:40, TodoTopics.tsx:65, WeekLoadPanel.tsx:53 | `<ul className="m-0 p-0 list-none *:px-1">`; the rail sits inside the row's inner element, so it moves with the padding as it moved with the card's | PASS |
| A03 | B2 | On the last row the line ends at the station, nothing below | apps/talos/site/src/components/atoms/MeanderRail.tsx:26-28 | `first: 'top-5 -bottom-px',` / `last: '-top-px h-[21px]',`; the last span stops at 20 px, where the first row's span starts (`top-5`), the station centre | PASS |
| A04 | B2 | A card with one row shows its station and no line | MeanderRail.tsx:25,32,44 and today-agenda.core.ts:35 | `only: null,` / `only: false,` / `{span === null ? null : (`; `if (isFirst) return isLast ? 'only' : 'first';` | PASS |
| A05 | B3 | Other rows run top to bottom; the turn lies on the separator, covering it | MeanderRail.tsx:26-27,55-57 | `middle: '-top-px -bottom-px',`; turn `'absolute -top-px left-[19px] w-2 h-[2px]'`, i.e. from 1 px above the row (the previous row's 1 px `border-b`) to 1 px into it | PASS |
| A06 | B4 | The separator is drawn under the line | TodoRow.tsx:102,128; WeekDayStation.tsx:49,54; AwaitedStationRow.tsx:27,32 | The separator is the `li`'s `border-b border-line`; the rail is inside a positioned element (`relative` row div, button or link) and extends `-bottom-px`/`-top-px` into that border, so it paints after it. In TodoRow the `li` is `overflow-x-clip`, which leaves `overflow-y` visible, so the 1 px into the border is not clipped | PASS |
| A07 | B5 | No separator under the last row, as before | TodoRow.tsx:102 | `border-b border-line last:border-b-0` unchanged (also WeekDayStation.tsx:49, AwaitedStationRow.tsx:27) | PASS |
| A08 | B6 | Swipe colour shows inside the row and nothing outside the card | TodoRow.tsx:102,106,115 | `<li className="relative overflow-x-clip …">` with `'absolute inset-0 flex items-center pl-4 bg-success-soft …'`; horizontal overflow of the translated row is clipped by the `li`, and the card's `overflow-hidden` clips the rest | PASS |
| A09 | B7 | In « Par sujet » the line runs through todos then commitments as one line, B2 on the last of either | TodoTopics.tsx:75,82,99-102 | `stretch: selectMeanderStretch(index, group.todos.length + group.awaited.length),` / `const position = group.todos.length + index;` / `selectMeanderStretch(position, group.todos.length + group.awaited.length)` | PASS |
| A10 | Behaviours preamble | « Tes N todos du jour », « Semaine » and each « Par moment » group get the same rule | DayTodos.tsx:48; TodoMoments.tsx:53; WeekDayRow.tsx:48; WeekLoadPanel.tsx:59 | `stretch: selectMeanderStretch(index, dayTodos.length),` / `selectMeanderStretch(index, group.todos.length)` / `selectMeanderStretch(position, dayCount)` / `dayCount={week.days.length}` | PASS |
| A11 | Out of scope 1 | Lanes, colours and station rings unchanged | MeanderRail.tsx:14-22; TodoTopics.tsx:119 | `LANE_POSITION` and `TONE_COLOR` untouched by the diff; the empty-card line moved `px-3` to `px-4`, which keeps its 16 px inset now the card has no `px-1` | PASS |
| A12 | Out of scope 2 | The tab-bar meander mark does not change | (none) | No tab-bar file in `git diff --name-status` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 10 changed `apps/` files | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals, names carry intent | read in full | `STRETCH_SPAN`, `STRETCH_TURNS`, `hasTurn`, `dayCount`, `rowPosition`, `rowCount`; none found | PASS |
| B03 | Magic numbers and strings are named constants | read in full | Class strings live in the `STRETCH_SPAN` / `STRETCH_TURNS` records (MeanderRail.tsx:24-36); the only literal arithmetic is `rowCount - 1` (today-agenda.core.ts:34) | PASS |
| B04 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on changed files | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | No array index added; record lookups `STRETCH_SPAN[stretch]` are keyed by the closed union `MeanderStretch` | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards 01: "a `build…`, `project…` or `select…` returns what its verb says" | read today-agenda.core.ts in full | `export function selectMeanderStretch(rowPosition: number, rowCount: number): AgendaMeanderStretch` at :32 picks one of four values from its inputs | PASS |
| B08 | Standards 01: "a boolean name is not negated" | read in full | `isFirst`, `isLast` (today-agenda.core.ts:33-34), `hasTurn` (MeanderRail.tsx:41) | PASS |
| B09 | Standards 01: "a comment documents something the code cannot say" | read in full | No comment added | PASS |
| B10 | Standards 01: "a definition in a `VOCABULARY.md` … still true" | no `VOCABULARY.md` or `INVARIANTS.md` changed; apps/talos/VOCABULARY.md:135 "one **station** per day on the meander line" still holds | — | PASS |
| B11 | Standards 02: choice between `.core.ts` and `.utils.ts` | read | `selectMeanderStretch` is a rule of the meander line, beside `selectMeanderLane` in `today-agenda.core.ts`, which apps/talos/DESIGN.md:46 names as the home of the line's rules | PASS |
| B12 | Standards 05: "a prop set has not grown a family of booleans where one variant string belongs" | read MeanderRail.tsx in full | `readonly isFirst: boolean;` replaced by `readonly stretch: MeanderStretch;` (:11) | PASS |
| B13 | Standards 05: "every screen holds together at 375 pixels" | — | Routed to /visual-validation, which the spec's measurements at 375 × 812 already target | PASS (routed) |
| B14 | Standards 08: "a set of more than two visual variants goes through `cva` or a lookup record" | read in full | Four stretches through `STRETCH_SPAN` and `STRETCH_TURNS` records (MeanderRail.tsx:24-36), no conditional chain | PASS |
| B15 | Standards 10: "a test name states the behaviour and the condition" | read the changed tests | `it('starts the line at the first station and ends it at the last one'` (today-agenda.core.test.ts:17), `it('draws no line through a card that holds one station'` (:26) | PASS |
| B16 | Standards 01: "each test named under a rule asserts that rule" | read App.todo.test.tsx:182-212 | The moment test now reads the rail of « Sans date » (two rows) and asserts `[data-moment="later"] [data-meander-line]` is null for the one-row « Plus tard » group (:211), which matches its new behaviour | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed 41047dfba3924c527d732a4bc9291d214e09ac82 --coverage --reporter=verbose` | 0. 10 files, 90 tests passed, named including `site/src/components/organisms/today-agenda.core.test.ts`, `site/src/App.todo.test.tsx`, `site/src/components/organisms/TodoTopics.test.tsx`, `site/src/components/molecules/TodoRow.test.tsx`, `site/src/App.test.tsx`. Coverage of `today-agenda.core.ts` 100 / 100 / 100 / 100 | PASS |
| C02 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh 41047dfba3924c527d732a4bc9291d214e09ac82 apps/talos` | 0. `today-agenda.core.ts` 23 killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` under apps/talos has a sibling `*.utils.test.ts` | 10 of 10 present | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B2: the last row of a card gets the stretch that ends at its station | `it('starts the line at the first station and ends it at the last one'` at apps/talos/site/src/components/organisms/today-agenda.core.test.ts:17; fails at `expect([0, 1, 2, 3].map((position) => selectMeanderStretch(position, 4))).toStrictEqual(['first','middle','middle','last'])` (:18). The pixel end is routed | PASS |
| D02 | B2: a card with one row shows its station and no line | `it('draws no line through a card that holds one station'` at today-agenda.core.test.ts:26, `expect(selectMeanderStretch(0, 1)).toBe('only');` (:27); and in the DOM, `it('groups the todos by moment, …'` at apps/talos/site/src/App.todo.test.tsx:182, `expect(tree.container.querySelector('[data-moment="later"] [data-meander-line]')).toBeNull();` (:211) on the one-row « Plus tard » group | PASS |
| D03 | B3: every other row runs the line from top to bottom | today-agenda.core.test.ts:18, the `'first'` and `'middle'` entries of the same `toStrictEqual`; App.todo.test.tsx:209 `expect(undatedRail).not.toBeNull();` on the two-row « Sans date » group | PASS |
| D04 | B7: in « Par sujet », the line runs through a topic's todos and then its commitments as one line (a todo followed by a commitment is not the end of the line) | (none found). `it('groups by subject …'` at App.todo.test.tsx:226 renders « Revue Atlas » with two todos then one awaited commitment and asserts only the row texts. Failing case, probed: with TodoTopics.tsx:75 changed to `selectMeanderStretch(index, group.todos.length)`, the second « Revue Atlas » todo (row 2 of 3) draws the `'last'` stretch, so the line stops above « Alice · Envoyer les chiffres »; `vitest run --project core site/src/App.todo.test.tsx site/src/components/organisms/TodoTopics.test.tsx` still passed 11 of 11 | FAIL (blocking) |
| D05 | B7: B2 applies to the last of them, whether a todo or a commitment | (none found). No test reads the rail of an `AwaitedStationRow` or of the last todo in a topic with no commitments. Failing case, probed in the same run: with `stretch: "middle"` at TodoTopics.tsx:99, the last commitment of « Sans sujet » (« Camille · Renvoyer le contrat ») draws the line down to its bottom edge, below its station; both test files still passed | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD --stat -- *.service.ts *.repository.ts *.controller.ts apps/talos/api apps/talos/domain` printed nothing; the diff is site components, one pure function and tests, with no module-level variable added | PASS |

## Blocking findings

- D04 — no test asserts that in « Par sujet » the line is counted over todos plus commitments, so a todo followed by a commitment could end the line and every test would pass.
- D05 — no test asserts that the last commitment of a topic (or the last todo of a topic without commitments) gets the stretch that ends at its station.

## Non-blocking findings

- none

## Notes

- `MeanderStretch` (atoms/MeanderRail.tsx:6) is written out by hand beside `AgendaMeanderStretch` (organisms/today-agenda.core.ts:5), as `MeanderLane` / `MeanderTone` already were. A drift would fail type-checking where the organisms pass one into the other, so nothing breaks. Should one be derived from the other, given the atom cannot import from an organism?
- `last: '-top-px h-[21px]'` (MeanderRail.tsx:28) holds 20 px for the station centre that `first: 'top-5 …'` (:26) also holds. Should both read one value, so moving the station cannot leave the line ending 4 px short?
- apps/talos/DESIGN.md:43 uses "the stretch of line through « Aujourd'hui »" for a tone segment, while `MeanderStretch` now names a row's span shape. Is the shared word intended?
- Only `TodoMoments` has a DOM test of the one-row case (App.todo.test.tsx:211). `DayTodos` (one todo picked for the day) and `WeekLoadPanel` pass their counts at DayTodos.tsx:48 and WeekLoadPanel.tsx:59 with no test reading the rail. Should their wiring get one assertion each?
- `overflow-x: clip` (TodoRow.tsx:102) needs Safari 16 or later. Is an older iOS Safari in scope for the operator's phone?
- Friction not logged: `scripts/kaizen.sh log` refused in this detached worktree ("this checkout is on no branch"). Observation to log: `scripts/mutate-changed.sh <base> talos` printed "no gated file or mutation setup changed" and exited 0 although `apps/talos/site/src/components/organisms/today-agenda.core.ts` changed; `apps/talos` as the path mutated it.

## Verdict: FAIL
