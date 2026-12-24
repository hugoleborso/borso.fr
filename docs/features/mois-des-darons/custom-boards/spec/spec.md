# A member builds a board of charts and has it published

> The operator asked for this spec, answered three questions, read a summary of the product choices proposed in his place, and answered « Construis les tableaux » on 2026-12-24. **Approved** marks a choice that summary, or the mockup's own message, named. **Delegated** marks a technical choice made in his place, which he was not shown.

## Perspectives confronted

- [x] **Client / business**: success is that boards exist and are fun to look at. He approved the freeze on 1 February and the rule on deletion (2026-12-24).
- [x] **Product**: every member composes, an admin agrees before publication, a published board is frozen, and its author changes only their own version (2026-12-24).
- [x] **Tech-lead**: no dependency, no secret, no external service, so nothing needed his decision. The rows are delegated, by his go-ahead of 2026-12-24.
- [x] **Developer**: delegated, by his go-ahead of 2026-12-24.
- [x] **Designer**: he had the playable mockup, asked for the spec from it, then for the build, with no remark on its look (2026-12-24).

## Why

The application shows four views of the month, chosen by its author. The friends have their own questions, such as whether Pantoufle really goes to bed. A board lets one of them ask it with charts and put it in front of the group.

- **Output metric:** by the end of January, members have made boards and enjoy looking at them. His words: « Si on en a créé et que du coup c'est amusant de les regarder ».
- **Input metrics:** a member composes a board and proposes it; an admin publishes it; another member opens it and moves its slider.
- **Field observation:** the operator's request of 2026-12-24. No friend has been asked, and the competition has not started.

## Result

Mockups: https://claude.ai/artifact/1WS6LwpNkboMd8eJ3kKbg5, playable at phone and desktop widths, on the application's seeded month.

`Classement` gains a fifth tab, `Tableaux`. Audience: signed-in members only, like the rest of the application.

| Screen | What it holds |
| --- | --- |
| **Tableaux** | The list of boards: title, author, a drawing of the layout, a state. `Créer` starts one. |
| **A board** | Up to 8 cells that fit the screen, 2 by 4 on a phone and 4 by 2 on a desktop. A component takes 1, 2 or 4 cells. A tap enlarges one and shows its values as a table. |
| **Composing** | The same grid, with a `+` in each free cell, arrows to reorder, and `Proposer`. |
| **A component** | A live preview above four tabs: `Type`, `Données`, `Filtres`, `Curseur`. |

Where the mockup and this spec differ, the spec wins:

- There, changing a published board hides it from the others. Here the published version stays.
- `Copier` and `Mettre à l'affiche` are there. Nobody asked for them, so they are out.
- Its links to reset the data and to change role are tools of the mockup.
- There, only a component can be deleted. Here a board can be too.

## Use cases / edge cases

```mermaid
stateDiagram-v2
  [*] --> waiting: the author proposes, a frozen copy of the draft is sent
  waiting --> published: an admin accepts
  waiting --> refused: an admin refuses
  waiting --> replaced: the author proposes again
  published --> replaced: a later copy is accepted
```

The diagram follows a copy. The draft belongs to its author and stays editable whatever happens to its copies.

### Happy path

1. A member opens `Tableaux` and touches `Créer`. They name the board.
2. They touch a free cell and pick a type: text, number, light, shares, bars, line, bubbles, heat map or 3D bars.
3. They pick the data. A chart takes a dimension in X, then by type a measure or a second dimension in Y, a colour and a size.
4. They keep some values with filters, such as one member and one task.
5. They add a slider on any dimension. On a day or an hour it shows either everything up to that point or that point alone. A button plays it.
6. They fill other cells the same way. The draft saves itself, and only they see it.
7. They touch `Proposer`. The board shows `En attente` to them and to the admins, and to nobody else.
8. An admin opens it, and accepts or refuses. Accepted, every member sees it in `Tableaux`.
9. The author changes their version later. Everyone still sees the published one until an admin accepts the new one.

### Data a component can use

- **Rows:** the valid successes of adopted tasks, the ones the ranking counts.
- **Dimensions:** day, day of the week, hour, member, task, limit, with or without a photo, member who proposed the task. Days and hours are Paris ones.
- **Measures:** points, successes, percentage of the goal, points per success, distinct members, distinct tasks, active days.
- **Percentage of the goal:** points of the members who picked a goal, divided by the sum of those goals, over the members the filters keep.
- **A light** compares one measure with a number (`≥`, `≤`, `=`) and shows one of two texts.
- **Numbers are live.** Publishing freezes the layout, the texts and the settings, never the data.

### Edge cases

- The board is full at 8 cells: no `+` is left, and a size that no longer fits cannot be picked.
- A 4-cell component comes first on a desktop, so any set of 8 cells fits both grids.
- Shares, text, number and light fit one cell. Every other chart takes two or four.
- A colour on tasks shows 7 of them and groups the others as `Autres`.
- Filters that leave no success show `Aucune réussite` in a chart, and a number shows 0.
- The scale of a chart stays still while its slider moves.
- Before 1 January a board can be composed and proposed. Its charts are empty.
- An admin's own board waits like any other, and they may accept it themselves.
- The author proposes again while a copy waits: the new copy replaces it.
- A refused copy never touches the published one.
- An author with a published board and a newer draft can look at both.

### Error cases

- Proposing a board with no component or no name: the button stays disabled, and the API refuses.
- An admin decides on a copy the author has just replaced, or that another admin has just decided: refused, and the screen loads the current one.
- A member who is not an admin accepts or refuses: 403. A member asks for a draft or a waiting board of somebody else: 404.
- A setting outside the closed lists, more than 8 cells, or a text too long: refused.
- From 1 February every write is refused, "le mois est terminé".
- Saving fails: the board says so and keeps what was typed.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Who can compose | Admins / everyone | Every member (operator, 2026-12-24) |
| Who publishes | The author / an admin | An admin agrees first (operator, 2026-12-24) |
| Changing a published board | Live / through an admin | The author changes their own version. The published one never moves without an admin (operator, 2026-12-24) |
| Changing somebody else's board | Allow / forbid | Forbidden (operator, 2026-12-24) |
| What a board holds | Charts only / more | Charts in one, two and three dimensions, text, lights and numbers (operator, 2026-12-24). The nine types are those of the mockup |
| How many admins agree | One / a vote | One, as for refusing a success (approved, 2026-12-24) |
| An admin's own board | Accept it alone / another admin | They may accept it, as their vote counts on their own task (approved, 2026-12-24) |
| Reason with a refusal | None / mandatory | None. The author sees `Refusé` (approved, 2026-12-24) |
| Telling the admins | Push / the list | The list, where waiting boards come first (approved, 2026-12-24) |
| After 31 January | Freeze / keep composing | Freeze, as every other screen (approved, 2026-12-24) |
| Deleting a board | Never / its author | Its author, while no version is published, with a confirmation (approved, 2026-12-24) |
| Fitting a board on a screen | Scroll / 8 cells | 8 cells, because `docs/standards/05-frontend-architecture.md` refuses a page that scrolls (approved, 2026-12-24) |
| Where the numbers are computed | API / browser | Browser. `GET /api/successes`, `/api/tasks` and `/api/standings` already give every member these data, so no route is added for them (delegated, 2026-12-24) |
| Drawing the charts | A library / SVG by hand | SVG by hand, as `RaceChart.tsx` does. The mockup draws every chart that way (delegated, 2026-12-24) |
| Storing a board | One table per component / one text | One JSON text checked by zod at write and at read, because DSQL has no `jsonb` (delegated, 2026-12-24) |
| Assistants | Tools / none | None at first. The routes go in `TOOL_EXCLUSIONS` with the reason that a board is composed by eye (approved, 2026-12-24) |

**Out of scope:** copying a board, featuring one, comments and reactions, sharing outside the application, free queries, photos in a board, votes and refusal reasons as data, removing a published board.

## Architectural choices

No decision needs a new ADR: no dependency, no secret, no external service.

## Changes

### Types / domain model

```ts
type Dimension = 'day' | 'weekday' | 'hour' | 'member' | 'task' | 'limit' | 'proof' | 'proposer';
type Measure = 'points' | 'successes' | 'goal-share' | 'points-per-success' | 'members' | 'tasks' | 'active-days';

interface Slice {
  filters: readonly { dimension: Dimension; values: readonly (string | number)[] }[]; // starts empty, keeps everything
  slider: { dimension: Dimension; mode: 'until' | 'only' } | null;                    // starts null
}

// Every component also has: id, title ('' shows a title made from its settings), cells (1, 2 or 4).
type BoardComponent =
  | { kind: 'text'; text: string; isPoster: boolean }
  | ({ kind: 'number'; measure: Measure } & Slice)
  | ({ kind: 'light'; measure: Measure; comparison: '>=' | '<=' | '='; threshold: number; onText: string; offText: string } & Slice)
  | ({ kind: 'shares'; by: Dimension; measure: 'points' | 'successes' } & Slice)
  | ({ kind: 'bars'; x: Dimension; y: Measure; color: Dimension | null; isCumulative: boolean } & Slice)
  | ({ kind: 'line'; x: 'day' | 'weekday' | 'hour'; y: Measure; color: Dimension | null; isCumulative: boolean } & Slice)
  | ({ kind: 'bubbles'; by: Dimension; x: Measure; y: Measure; size: Measure } & Slice)
  | ({ kind: 'heat' | 'bars-3d'; x: Dimension; y: Dimension; measure: Measure } & Slice);

interface BoardContent { name: string; components: readonly BoardComponent[] } // 8 cells at most
type VersionOutcome = 'accepted' | 'refused' | 'replaced';

// GET    /api/boards                       -> BoardView[]
// POST   /api/boards                       BoardContent -> BoardView
// PUT    /api/boards/:id                   BoardContent -> BoardView, author only
// DELETE /api/boards/:id                   author only, nothing published
// POST   /api/boards/:id/versions          -> BoardView, author only, freezes the draft
// POST   /api/board-versions/:id/decision  { isAccepted: boolean } -> BoardView, admin only
interface BoardView {
  id: string;
  author: { memberId: string; pseudo: string };
  published: BoardContent | null;
  waiting: { versionId: string; content: BoardContent } | null; // null for anyone but the author and the admins
  draft: BoardContent | null;                                   // null for anyone but the author
  isLastVersionRefused: boolean;                                // false for anyone but the author
}
```

Filters keep identifiers of members and tasks, never pseudos or titles.

### Database changes

```sql
CREATE TABLE board (id, author_id, draft, created_at, updated_at);
CREATE TABLE board_version (id, board_id, content, submitted_at, decided_at, decided_by, outcome);
```

A version waits while `outcome` is null. The published one is the last accepted. A decision and a new proposal both update the board row in their transaction, so two of them at the same instant conflict and one is retried.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| board | own record | Tableaux, `Créer` | "C'est ton dashboard", 2026-12-24. The screen is the one of the mockup, approved with the build |
| board_version | part of board | a board, `Proposer` | "tu peux modifier ta version à toi, mais tu peux pas modifier la version publiée", 2026-12-24. The screen is the one of the mockup, approved with the build |

### Files to change

```
apps/mois-des-darons/domain/                           // NEW: board types, closed lists, bounds, cell count
apps/mois-des-darons/api/src/boards/                   // NEW: controller, service, repository, schema, INVARIANTS.md
apps/mois-des-darons/api/src/database/migrations/      // NEW: the two tables
apps/mois-des-darons/api/src/mcp/tool-coverage.core.ts // UPDATE: the exclusions
apps/mois-des-darons/api/src/__test/                   // UPDATE: seeded boards in every state
apps/mois-des-darons/site/src/lib/                     // NEW: board queries, aggregation. UPDATE: navigation
apps/mois-des-darons/site/src/components/              // NEW: list, board, composer, one drawing per chart
apps/mois-des-darons/site/src/i18n/fr/common.json      // UPDATE
apps/mois-des-darons/VOCABULARY.md                     // UPDATE: board, component, version of a board
```

### Test strategy

- **Unit tests** at 100% on the pure files: each measure and dimension, filters, slider modes, cumulated values, the cell count, the light, the scale, and each chart's geometry. The points of a board without filters equal the points of the ranking.
- **Back-end tests on Postgres:** who reads a draft, a waiting copy and a published one; every write by a stranger; an admin route called by a member; a published copy unchanged after its author edits, proposes and is refused; a decision against a replaced copy; two decisions at once; every write after the end.
- **`/visual-validation`** walks each numbered step and each edge and error case at 375 by 667 and 1280 by 720, with the clock on 24 January. It checks that nothing scrolls but a list of the same elements, and drags a 3D chart with `scripts/phone.sh`. It drives input metrics only, so a green run does not say the boards are fun.
- **`/technical-validation`** reviews the diff.

## Production strategy

### Analytics

- **Input metrics:** the events `board_proposed` and `board_decided` with its outcome. No threshold, because the group is too small for one. Opening a board stays in the browser and sends no event.
- **Output metric:** the operator looks at the published boards at the end of January and asks the friends.

### Zero-defect strategy

- Expected refusals join the closed list of `competition-refusal-codes.types.ts` and are not reported.
- A stored board that no longer reads as valid is left out of the list and reported to Sentry with its identifier, so one bad board never empties the screen.
- **Manual smoke after deploy:** none required.
