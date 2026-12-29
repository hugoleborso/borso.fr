# Plan — A member builds a board of charts and has it published

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Goal: a friend asks their own question of the month with charts and puts it in front of the group once an admin agrees. Governing ADRs: none, as the spec says. Paths are relative to `apps/mois-des-darons/` unless they start at the repository root. The choices made in the operator's place are the `delegated` rows of the spec, and nowhere else.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Who can compose, somebody else's board | Any member writes their own board and no other. A stranger's write answers 404, for an admin too | `api/src/boards/boards.service.ts`, `getOwnBoard`. Routers split by gate in `boards.controller.ts` | Controller test: `PUT`, `DELETE` and `POST versions` by a member and by an admin on a stranger's board all give `404 board-not-found` |
| Who publishes, how many admins, own board | One admin, their own board included | `boards.controller.ts`, admin router behind `requireAdmin` | Test: a member gets 403, the author who is an admin publishes their own |
| Changing a published board | A version is a frozen copy. No statement updates its content | `boards.repository.ts` writes `content` in one insert only | `git grep -n "content:" -- apps/mois-des-darons/api/src/boards/boards.repository.ts` shows the select and the insert. Test: publish, edit, propose, refuse, the published copy is equal |
| What `Proposer` freezes | The request carries the board. Draft saved and copy inserted in one transaction | `proposeBoard` in the service | Test: propose with a content the draft never held, both the draft and the waiting copy hold it |
| Reason with a refusal | None stored. `isLastVersionRefused` is true when the last submitted version is refused | `board-view.core.ts` | Unit test over refused then proposed, refused after published |
| Telling the admins | Waiting boards first, no push | `site/src/components/organisms/board-list.core.ts` | `git grep -n notifications -- apps/mois-des-darons/api/src/boards` prints nothing |
| After 31 January | `assertCompetitionIsOpen` first in every write | `boards.service.ts` | The five writes carry `frozenWrite` in `test/route-gates.test.ts` |
| Deleting a board | Author, nothing published, confirmed, its versions with it | `deleteBoard` in the service, `ConfirmSheet.tsx` | Test: `409 board-published`. No `board_version` row is left after a delete |
| Fitting a screen | 8 cells, `grid-auto-flow: dense`, 4-cell components first on a desktop | `domain/board-layout.core.ts`, `site/src/components/molecules/BoardGrid.tsx` | Gate 2, kept as a test over every arrangement |
| Where the numbers are computed | Browser, from `GET /api/boards`, `/api/successes`, `/api/tasks` | `site/src/lib/board-data/` | `test/boards-match-ranking.test.ts`: points by member equal `/api/standings` |
| Who can be picked | Every account, with its goal | `listBoardMembers` in `api/src/members/members.service.ts`, read by `GET /api/boards` | Test: an account with neither goal nor success is in `members`. No answer holds `isAdmin` or `username` |
| Drawing the charts | One atom per drawing, one pure geometry file beside it, no package | `site/src/components/atoms/*Drawing.tsx`, `*-drawing.utils.ts` | `git diff main...HEAD -- pnpm-lock.yaml` is empty |
| Storing a board | JSON text, encoded and decoded in one file | `boards.repository.ts`, `boards.schema.ts` | Test: a row written by hand with an unknown `kind` leaves the list and reports, the others stay |
| Assistants | None | `TOOL_EXCLUSIONS`, keys `* /api/boards/*` and `* /api/board-versions/*` | `tool-coverage.test.ts`, stale exclusions included |
| Reaching the boards before January | A row of the countdown opens a screen `boards` | `CountdownPanel.tsx`, `navigation.core.ts`, `routes/BoardsPage.tsx` | At the real clock: from the countdown to a proposed board in the browser |
| Naming a board | A sheet with one field at `Créer` | `CreateBoardForm.tsx` | Closing the sheet sends no request |
| Switching between versions | `Publié`, `En attente`, `Ma version`, from two faces up | `board-faces.core.ts`, `SegmentedChoice` | Unit test per reader: author, admin, member |
| Accepting on a phone | `Refuser` and `Accepter`, named, under the board | `BoardDecision.tsx` | `BoardsPage.test.tsx`, publishes what an admin accepts |
| Chart and values, enlarged | One sheet, the table is the one list | `BoardComponentSheet.tsx`, `Sheet` with a `board` width | No `[page-health]` line at 375 x 667 |
| Telling eight lines apart | A touch fades the others, in the sheet only | `ChartLegend.tsx`, `LinesDrawing.tsx` | Component test |
| Rows, dimensions, measures | See *Rules of the data* | `site/src/lib/board-data/` | One unit test per measure and per dimension |
| Refusals | Three codes: `board-not-found` 404, `board-published` 409, `board-version-decided` 409. A content no rule allows is `value-out-of-range` 400 | `domain/competition-refusal-codes.types.ts`, `competition-refusal.types.ts`, `site/src/lib/refusal-label.core.ts`, `common.json` | The three tables are total records, so a missing code fails the types |
| Analytics | `board_proposed`, `board_decided` with `outcome` | `recordProductEvent` in the service | Event test. No log line holds a name, a title or a text of a board |
| Wide event | `board.id`, `board.version_id`, `board.component_count`, `board.outcome`, `board.listed`, `board.unreadable`, `board.conflicting_versions` | `addWideEventFields` in the service | `test/wide-event-utils.ts` in the controller test |
| Seeded boards | Published, published with a newer draft, waiting, refused, draft | `api/src/__test/test-seed-boards.core.ts` | `test-seed.controller.test.ts` finds each state, before and during January. Between them the boards hold the nine types |
| Vocabulary | Board, component, version of a board, dimension, measure | `VOCABULARY.md`, `INVARIANTS.md` of `domain`, `api/src/boards`, `site/src/lib/board-data` | Each rule names its test |
| Pattern coherence | TanStack Query for the server, the place store for what is open, `useState` for the draft being composed. TanStack Form only for the one-field creation: the editor has no submit, it saves as it changes. No new state library | `BoardComposer.tsx`, `draft-saving.hook.ts` | `git diff main...HEAD -- apps/mois-des-darons/package.json` is empty |
| Pattern coherence, duplication | `element-size.hook.ts` is close to pragma's `element-width.hook.ts` and is not shared: it reads two sides, and moving pragma's file would deploy pragma with this feature | `site/src/lib/element-size.hook.ts` | Named here as a choice |
| Out of scope | Copying, featuring, comments, sharing outside, free queries, photos, reasons, removing a published board | (out of scope) | No route or key for them |

## Rules the slices share

### Database

```sql
CREATE TABLE board (id uuid PRIMARY KEY, author_id text NOT NULL, draft text NOT NULL,
  created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL);
CREATE TABLE board_version (id uuid PRIMARY KEY, board_id uuid NOT NULL, content text NOT NULL,
  submitted_at timestamptz NOT NULL, decided_at timestamptz, decided_by text, outcome text);
```

- Generated by `pnpm --filter @borso-app/mois-des-darons run db:generate`, never by hand. Every column is in its `CREATE TABLE`. No index and no foreign key: a group of friends makes few rows.
- Propose, decide and delete each open a transaction, read the board row `FOR UPDATE`, then write that same row (`updated_at`, or the delete). The write is what makes two of them conflict on DSQL.
- Decide claims the version with `outcome IS NULL` in its `WHERE`, and turns the former `accepted` into `replaced` in the same transaction. No row returned is `board-version-decided`.
- Propose turns the waiting version into `replaced`, saves the draft and inserts the copy.
- A plain save is one `UPDATE` with the author in its `WHERE`.
- One select reads the versions waiting, accepted and refused. The refused content is dropped by the projection.

### Domain

`domain/board.types.ts` holds the types of the spec and the closed lists. `domain/board-rules.core.ts` holds `isBoardComponentAllowed`, read by the API schema and by the editor, so the editor never offers what the API refuses:

- `text`, `number`, `light` and `shares` take 1, 2 or 4 cells, every other kind 2 or 4.
- `bars` and `line` cumulate on `day`, `weekday` or `hour` only. `bars` take a colour for `points` and `successes` only. A colour is never `day`, `hour` or the X. X and Y of `heat` and `bars-3d` differ.
- `until` on `day` or `hour` only. One filter per dimension, 1 to 100 values each.
- Name 40 characters, title 60, text 120, each text of a light 24, threshold 0 to 99,999 with one decimal. They join `INPUT_BOUNDS`.
- A draft may have no name and no component. A proposal has both.

### Rules of the data

- `buildBoardFacts(successes, tasks)` gives one fact per success not refused: `points`, `day`, `weekday`, `hour` in Paris, `memberId`, `taskId`, `limit`, `proof`, `proposerId`. `limit` and `proposerId` come from the task.
- The axis of a dimension is a list that does not depend on the slider. Days are those begun, 1 January to today. Hours run from the first to the last hour any success has. Members are every account, oldest first. Tasks are the adopted ones. A filter offers all 31 days and 24 hours, so a board can be composed in December.
- `goal-share` divides by the goals of **every member the cell keeps**, scored or not. The mockup divides by the goals of those who scored, which is wrong. A measure is `number | null`, null only for `goal-share` without a goal: the category leaves the axis, a number or a light says `Sans objectif`, and the light is off.
- A cumulated value recounts the facts up to the category. It never adds up values, because distinct members do not add up.
- The top of a scale is the highest value over every position of the slider, computed once by the tile. The position lives below it, so a slide recomputes one component at one position.
- A dimension of 8 values or fewer gives each value the colour of its rank in the whole axis, before filters. Past 8, the 7 largest over the whole slider take the colours in axis order and the rest is `Autres` in grey.

### Look

- Eight series colours and one grey join `site/src/styles/tokens.css` as `--color-series-1` to `-8` and `--color-series-other`, with the values of the mockup's `PAL` and `GREY`. The heat map and the 3D bars reuse `--color-heat-*`.
- Two of the eight are under 3:1 on paper and the lightest heat step too (gate 3), so a legend and the table of values always go with them, and a colour is never the only clue.
- Drawings are in real pixels, from `element-size.hook.ts`, because labels must be placed against each other. No `preserveAspectRatio="none"`.
- **No label disappears on a phone.** Bars by name are horizontal. A name sits beside its bar when every name shown fits in 46 % of the width, else on its own line above its bar. Columns whose names do not fit shorten them, `Lun.` then `L`. Only days and hours skip labels, evenly. What does not fit counts itself, `et 5 autres`. The smallest text is 12 px. Each geometry test asserts it at 155 x 90, 340 x 90, 340 x 210 and 960 x 400.
- A tile is a picture with one tap, to enlarge or to edit. Its slider is a band below, outside the button. A sideways drag on 3D bars turns them and cancels the tap.
- Every tap target is 44 px or more. The mockup's 36 by 32 px arrows are not.
- Site slices start with the `impeccable` skill, and slices 4 and 5 with `dataviz`.

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| List of boards in the tabs | `?ecran=classement&vue=tableaux` | `replaceWith` | replace | On tap, never on mount |
| Board, version, component | `?ecran=tableaux`, `&tableau=<id>`, `&version=publie` or `attente` or `brouillon`, `&composant=<id>` | `openInPlace` to open, `closeInPlace` to close, `replaceWith` to switch version | push to open, replace to switch | On tap. The initial render only reads |
| Unknown board or component | same | none | N/A | The list, or the board, shows. The address is not rewritten |
| Position of a slider, angle of 3D bars | none | none | N/A | Lost when the board closes |
| Draft being composed | API | `PUT /api/boards/:id` | N/A | On change only. Opening `Ma version` sends nothing |

## Slices

One agent per slice, in this order. Each one commits only pure modules that a screen or a route already calls, because `scripts/gates/pure-modules-have-callers.gate.ts` refuses the others at commit. Tests sit beside the file:

| File under test | Blueprint of its test |
|---|---|
| `*.core.ts`, `*.utils.ts`, `*.schema.ts` | `test-pure-unit`, `test-exhaustive-domain` for a lookup |
| `*.controller.ts`, `test/*.test.ts` | `test-back-e2e` |
| component | `test-component-render`, with `test-jsdom-gap-stub` for `ResizeObserver` |
| `*.queries.ts` | `test-query-hook` |
| `*.hook.ts` | `test-hook-probe` |
| `*.adapter.ts` | `test-jsdom-gap-stub` |

### 1. Store, propose and decide boards behind the API

| New file | Blueprint |
|---|---|
| `domain/board.types.ts` | `domain-types-module` |
| `domain/board-rules.core.ts` (`isBoardComponentAllowed`), `domain/board-layout.core.ts` (`countCells`) | `core-decision` |
| `api/src/boards/boards.schema.ts` (two tables, content, proposal, decision) | `schema-dsql-constraints` |
| `api/src/boards/boards.repository.ts` | `repository-query`, `repository-json-column`, `repository-owned-transaction`, `repository-conditional-claim` on the claim |
| `api/src/boards/board-view.core.ts` | `core-view-hiding-what-only-one-reader-may-see` |
| `api/src/boards/boards.service.ts` | `service-orchestration`, `service-read-model` for the list |
| `api/src/boards/boards.controller.ts` (`memberRouter`, `adminRouter`) | `controller-split-routers` |
| `api/src/boards/INVARIANTS.md` | none |
| `api/src/database/migrations/0005_*` | none, generated |

Changed: `app.ts`, `database/schema.ts`, `members.service.ts` and `member-view.core.ts` (`listBoardMembers`), `input-bounds.core.ts`, the refusal codes with their French sentences, `tool-coverage.core.ts`, `test/route-gates.test.ts`, `VOCABULARY.md`, `domain/INVARIANTS.md`.

Races to prove with `runSecondWhileFirstWaitsOnHold`: two decisions, a decision against a new proposal, a deletion against an acceptance.

### 2. List the boards, create one and open them before January

| New file | Blueprint |
|---|---|
| `api/src/__test/test-seed-boards.core.ts` | `test-fixtures-object-mother` |
| `site/src/lib/queries/boards.queries.ts` (list, create) | `query-module`, `query-pessimistic-mutation` |
| `site/src/lib/queries/board-cache.core.ts` | `core-projection` |
| `site/src/components/organisms/board-list.core.ts` (order, state) | `core-view-projection` |
| `site/src/components/molecules/BoardRow.tsx`, `site/src/components/atoms/BoardSketch.tsx` | `molecule-presentational`, `atom-plain` |
| `site/src/components/organisms/BoardList.tsx` | `organism-query-owning` |
| `site/src/components/organisms/CreateBoardForm.tsx`, `create-board-form.core.ts` | `organism-form`, `core-form-schema` |
| `site/src/routes/BoardsPage.tsx` | `route-list-page` |

Changed: `navigation.core.ts` (screen `boards`, whose rail screen is `standings`, and three fields in `Place`), `RootPage.tsx`, `standings-view.core.ts`, `StandingsBoard.tsx`, `CountdownPanel.tsx`, `SegmentedChoice.tsx`, `ListRow.tsx` if the sketch needs room, `common.json`, the seed.

- The first row of the list is `Créer`, with its icon. It is absent once the month is over.
- The five tabs do not fit today. Measured with a fifth tab added in the page: 423 px wide in a 375 px screen, and exactly 375 with 6 px of padding on each side of a tab, 360 too. Only the `tabs` variant changes.
- The state of a row is one word: `En attente`, `Refusé`, `Brouillon`, or nothing for a published board.
- A tap on a board opens the page of slice 3. Until then it shows the name and the author.

### 3. Show a board with its texts, numbers and lights

| New file | Blueprint |
|---|---|
| `site/src/lib/board-data/board-facts.core.ts` | `core-projection` |
| `site/src/lib/board-data/board-dimensions.core.ts` | `core-lookup-table` |
| `site/src/lib/board-data/board-measures.core.ts` | `core-lookup-table` |
| `site/src/lib/board-data/board-reading.core.ts` (filters, figure, light) | `core-view-projection` |
| `site/src/lib/board-data/board-wording.core.ts`, `board-wording.hook.ts` (names, automatic title, number format) | `core-label-key`, `hook-stateless-callback` |
| `site/src/lib/board-data/INVARIANTS.md` | none |
| `site/src/lib/board-data/board-data.hook.ts` (the three reads as one) | `hook-stateless-callback` |
| `site/src/components/atoms/FittedFigure.tsx`, `Lamp.tsx`, `PosterText.tsx` | `atom-plain`, `atom-lookup-variants` for the lamp |
| `site/src/lib/text-fit.adapter.ts`, `text-fit.core.ts` | `ref-callback-browser-api`, `core-view-projection` |
| `site/src/components/molecules/BoardGrid.tsx` | `molecule-presentational` |
| `site/src/components/organisms/BoardTile.tsx`, `board-drawing.types.ts` | `organism-presentational`, `component-lookup-table` |
| `site/src/components/organisms/BoardView.tsx`, `board-faces.core.ts` | `organism-screen-that-cannot-scroll`, `core-view-projection` |
| `test/boards-match-ranking.test.ts` | `test-back-e2e` |

`BoardGrid` takes the height that is left, `flex-1 basis-0 min-h-0` with rows `minmax(0, 1fr)`, and each tile places its content absolutely, so no content can push the page. At 375 x 667 a cell is about 116 px high: 667, less 72 of navigation, 56 of header, 44 of versions and the gaps. The six other kinds show an empty plot until slices 4 and 5.

### 4. Draw shares, bars and lines

| New file | Blueprint |
|---|---|
| `site/src/lib/element-size.hook.ts` | `hook-external-store` |
| `site/src/lib/board-data/board-slider.core.ts` (positions, the facts at one of them) | `core-view-projection` |
| `site/src/lib/board-data/board-series.core.ts` (series, `Autres`, colours, highest value) | `core-view-projection` |
| `site/src/components/atoms/chart-scale.utils.ts`, `chart-labels.utils.ts` | `utils-geometry` |
| `site/src/components/atoms/SharesDrawing.tsx`, `ColumnsDrawing.tsx`, `NamedBarsDrawing.tsx`, `LinesDrawing.tsx` | `atom-plain` |
| `site/src/components/atoms/shares-drawing.utils.ts`, `columns-drawing.utils.ts`, `named-bars-drawing.utils.ts`, `lines-drawing.utils.ts` | `utils-geometry` |
| `site/src/components/atoms/ChartLegend.tsx` | `atom-plain` |
| `site/src/components/organisms/BoardShares.tsx`, `BoardBars.tsx`, `BoardLines.tsx` | `organism-presentational` |

A drawing atom takes categories, series and a size, and knows neither a member nor a task. The organism turns a component and its data into those. Bars over a day, a weekday or an hour stand, the others lie. Until slice 6 a component with a slider shows its last position. A line stops at the slider when the slider moves its own X.

### 5. Draw bubbles, heat maps and 3D bars

| New file | Blueprint |
|---|---|
| `site/src/lib/board-data/board-crossing.core.ts` (two dimensions), `board-bubbles.core.ts` | `core-view-projection` |
| `site/src/components/atoms/BubblesDrawing.tsx`, `HeatDrawing.tsx`, `Bars3dDrawing.tsx`, `HeatKey.tsx` | `atom-plain` |
| `site/src/components/atoms/bubbles-drawing.utils.ts`, `heat-drawing.utils.ts`, `bars-3d-drawing.utils.ts`, and what they share, `bubble-names.utils.ts`, `axis-names.utils.ts`, `heat-key.utils.ts` | `utils-geometry` |
| `site/src/lib/sideways-drag.hook.ts`, over `sideways-drag.core.ts` | `hook-stateful-helper`, `core-decision` |
| `site/src/components/organisms/BoardBubbles.tsx`, `BoardHeat.tsx`, `BoardBars3d.tsx`, and `BoardCrossing.tsx` which the last two share | `organism-presentational` |

Bubbles have one colour and carry their name. The 3D bars are drawn back to front, and turn from the keyboard through a hidden range input, as `RaceChart.tsx` does for its days.

### 6. Move a slider, play it and enlarge a component

| New file | Blueprint |
|---|---|
| `site/src/components/molecules/slider-play.hook.ts` | `hook-timer-owned-by-handlers` |
| `site/src/components/molecules/SliderBar.tsx` | `molecule-presentational` |
| `site/src/lib/board-data/board-values.core.ts` (rows of the table), `board-values.types.ts` | `core-view-projection`, `domain-types-module` |
| `site/src/components/molecules/ValuesTable.tsx` | `molecule-presentational` |
| `site/src/components/organisms/BoardComponentSheet.tsx`, `BoardValues.tsx` | `organism-presentational` |
| `site/src/components/atoms/ChartCanvas.tsx`, `SeriesSwatch.tsx`, `series-focus.core.ts` | `atom-plain`, `core-decision` |
| `site/src/lib/shown-focus.adapter.ts` | `ref-callback-browser-api` |

A slider starts on its last position, and play from there starts over. The timer stops when a finger takes the slider and when the tile leaves the page, through the cleanup of a ref callback, since the repository has no `useEffect`. A slider with no position, before January, does not show. `Sheet.tsx` gains a `board` width whose body does not scroll.

### 7. Compose a board and save it

| New file | Blueprint |
|---|---|
| `site/src/components/organisms/board-draft.core.ts` (rename, add, change, move, remove) | `core-client-state-machine` |
| `site/src/components/organisms/component-wishes.core.ts` (settle a component from what its author wished) | `core-decision` |
| `site/src/components/organisms/board-moves.core.ts` (the next order that moves a component on this screen) | `core-decision` |
| `site/src/lib/wide-screen.hook.ts` | `hook-external-store` |
| `site/src/components/organisms/draft-saving.hook.ts`, `draft-saving.core.ts` | `hook-timer-owned-by-handlers`, `core-decision` |
| `site/src/components/organisms/BoardComposer.tsx` | `organism-screen-that-cannot-scroll` |
| `site/src/components/organisms/ComponentEditor.tsx` | `organism-table-dispatch` |
| `site/src/components/organisms/ComponentTypePanel.tsx`, `ComponentDataPanel.tsx`, `ComponentFiltersPanel.tsx`, `ComponentSliderPanel.tsx` | `organism-presentational` |
| `site/src/components/organisms/component-editor.core.ts`, `component-filters.core.ts` (what each list offers) | `core-view-projection` |
| `site/src/components/atoms/SelectBox.tsx` | `atom-plain` |
| `site/src/components/molecules/SelectField.tsx` | `molecule-presentational` |
| `site/src/components/molecules/ConfirmSheet.tsx` | `molecule-presentational` |

- `settleComponent` keeps every setting the new kind still allows, and `isBoardComponentAllowed` accepts each of its answers. A test walks every change of kind.
- The draft lives in `BoardComposer`, above the grid and the editor, so moving between them loses nothing and a refetch never overwrites what is typed.
- A tap saves at once, typing 600 ms after the last key, and closing or proposing saves what is pending. Saves of one board share a mutation `scope`, so they leave one after the other in order. A failed save shows its sentence and `Réessayer`, and the draft stays on screen.
- What the network refused stays in the query cache under its own key, apart from the list, so it survives leaving the board and never passes for a saved draft.
- `findMove` counts only the top row of a large component. A search over the 127 orders eight cells allow, on both screens, found no move its second row changes.
- `SelectField` is a native `<select>`. `SegmentedChoice` stays the rule up to four options, and a dimension has eight.
- At 375 x 667 the editor keeps 200 px of preview and gives the panel about 290: at most four rows of 44, or nine types and three sizes. Only the list of filter values scrolls.

### 8. Propose, accept, refuse and delete a board

| New file | Blueprint |
|---|---|
| `site/src/components/organisms/BoardDecision.tsx` | `organism-mutation-panel` |
| `site/src/components/organisms/DeleteBoardButton.tsx` | `organism-mutation-panel` |
| `site/src/components/organisms/ProposeBoardButton.tsx` | `organism-presentational` |
| `site/src/components/organisms/board-actions.core.ts` (who sees which action) | `core-view-intent` |
| `site/src/components/atoms/ActionBar.tsx` | `atom-plain` |

Changed: `boards.queries.ts` (propose, decide, delete), `BoardView.tsx`, `BoardComposer.tsx`, `BoardsPage.tsx`, `ConfirmSheet.tsx` (a failure, and the action disabled). A refused decision invalidates the list, so the screen loads the current copy. `BoardsPage` holds the failure, because the board it was about may be gone.

A proposal and a save are the same request on two routes, `useSendDraft`: both keep what was typed until the server has it, and share the write queue of their board with the deletion. `BoardComposer` proposes and leaves `ProposeBoardButton` to draw, because `Réessayer` proposes too. Then walk the whole journey as three members in the browser, at 375 x 667 and 1280 x 720: compose, propose, refuse, propose again, accept, change, and look as somebody else.

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A draft or a waiting copy reaches somebody who may not see it | high | One projection builds every answer. The site never filters | Controller test that reads the list as author, admin and member, and searches the whole text of the answer for the name of the hidden board |
| A published board changes without an admin | high | No update of `content`. The claim needs `outcome IS NULL` | Test on the equality of the copy after an edit, a proposal and a refusal |
| Two concurrent writes leave two waiting or two published versions | high | Board row read for update and written in each transaction | Three races held in tests. In production, `board.conflicting_versions` over 0 in the wide event of the list, the count of boards with two waiting or two published copies |
| An older draft is published than the one on screen | high | `Proposer` sends the board | Controller test with a content the draft never held |
| The boards and the ranking disagree | high | The facts drop refused successes and read points from the same answer | `test/boards-match-ranking.test.ts` on the seeded month, refused successes included |
| The day or the hour of a success shifts with the time zone of the phone | medium | `Intl` with `Europe/Paris`, `selectParisDay` | Unit test at 23:30 UTC on 31 December, run under `TZ=America/New_York` too |
| Stored boards stop reading after a later change of the schema | medium | Strict schema at read, one stored board of each kind frozen as a fixture | The fixture test fails on the change. In production, a Sentry issue `UnreadableBoardError` with the identifier |
| A page scrolls or a tile overflows on a short phone | medium | Grid that takes what is left, tiles placed absolutely | `[page-health]` after each screenshot, `/visual-validation` at 375 x 667, on the longest texts the bounds allow |
| The install band hides the last cells on a phone browser | medium | The band is in the flow of the shell, so the grid shrinks above it. Slice 3 checks it with the band open | Screenshot at 375 x 667 before it is dismissed |
| Labels lost or on top of each other | medium | The label rules above, asserted by the geometry tests | Eyes on the seeded boards at both widths, in `/visual-validation` |
| Colours that a colour-blind reader mixes up | medium | Legend, table, and a touch that fades the others | Gate 3, run again if a colour changes |
| Sliding is slow on an old phone | low | Scale computed once, one component redrawn | Measured in slice 6 on the built site, processor slowed 4 times: at most 77 ms from the move to the last change of a chart, on every slider of three test boards, at 375 px. The drawing follows the slider with `useDeferredValue`, so the slider itself answers first |
| The last letters typed are lost when the browser closes within 600 ms | low | Tap saves are immediate, and leaving the composer saves | Accepted. The author sees the shorter text at the next visit |
| Two devices of one author overwrite each other | low | Last save wins, as the spec says | Accepted |
| The test clock moved back shows successes the ranking hides | low | None. `GET /api/successes` has no upper date, and production has no test clock | Only on a preview where the clock went back after a declaration |

## Pre-flight gates

1. Site and API tests: `pnpm --filter @borso-app/mois-des-darons run test:core`, then `test:e2e`.
   Base, 2026-12-24: `test:core` passed, 150 files and 982 tests. Of `test:e2e`, `route-gates`, `tool-coverage` and `migrations.audit` ran and passed, 11 tests.
2. Any set of 8 cells fits both grids, by trying every arrangement.
   Run on a sketch of the rule: 127 arrangements, 0 that do not fit. Without the 4-cell components first, 14 fail on a desktop, such as `1,1,1,4`. It becomes `board-layout.core.test.ts`.
3. Colours, with the `dataviz` skill's `scripts/validate_palette.js "#b8432f,#257de0,#c98a00,#7a3b8f,#7f8f1e,#ee7fac,#2f5fae,#00a080" --mode light --surface "#fbf9f6"`.
   Run: no failure between neighbours, contrast warning on `#c98a00` (2.81) and `#ee7fac` (2.42). First against last, for the ring of the shares: pass. With `--pairs all`: fail, 2.2 between `#7f8f1e` and `#c98a00`, hence the touch that fades the others. The heat ramp fails on its lightest step only, 1.40.
4. No package added: `git diff --stat main...HEAD -- pnpm-lock.yaml pnpm-workspace.yaml apps/mois-des-darons/package.json` prints nothing.
5. Weight of the site: `pnpm --filter @borso-app/mois-des-darons build`. Base: 769.59 kB, 241.43 kB compressed. Write the new number in the pull request. No budget is set, because none exists for this application.
6. The boards route names are free on the base: `git grep -n "api/boards\|board_version\|BoardContent" -- apps/mois-des-darons` prints nothing. Run: nothing.
7. Touch, on the running application: `scripts/phone.sh drag` turns the seeded 3D bars and does not enlarge them, `scripts/phone.sh touch` on the same tile does. Needs slice 6.
8. `/technical-validation docs/features/mois-des-darons/custom-boards/spec/spec.md`.
9. `/visual-validation docs/features/mois-des-darons/custom-boards/spec/spec.md`.
10. `human:` whether the seeded boards are fun to look at. The operator, on the preview, if he wants to. No task is asked of him.

## Open questions / unknowns

- None blocks the implementation. The ambiguities met while planning are answered as `delegated` rows of the spec, dated 2026-12-24.

## Missing technical skills

- None. `impeccable` covers the screens and `dataviz` the charts. Neither covers a chart that must read in a cell of 116 px, so the label rules above are written here.
