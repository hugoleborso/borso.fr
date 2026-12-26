# Technical validation — A member builds a board of charts and has it published

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/cool-mccarthy-ifi2a8
- Base: d011c159dc7596bdd6089b76f130405c1621071c
- Run at: 2026-12-24T05:41:46Z
- Round: 1
- Reviewed: a8b8defe01100ddc10ca73dc6037d71eccc68902
- Touched workspaces: @borso-app/mois-des-darons

3 use cases routed to /visual-validation; out of scope for this report. They are the cut name that reads whole once enlarged, the absence of any scroll, and the drag of a 3D chart by a finger. Rows of A about the look cite the code only. Their rendering is the visual validator's.

The brief gave neither `base_ref` nor `round`. The base is `git merge-base origin/main HEAD`, and the round is 1 because the folder held no earlier report. A merge of `main` (`5a85ebc312b7f1c4e6e2fbebaff05f8f26535963`) sits in the branch, and its other parent is that base, so the diff holds the feature alone.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Who can compose | Every member | apps/mois-des-darons/api/src/boards/boards.controller.ts:33 | `.use('*', requireMember)` | PASS |
| A02 | Who publishes; how many admins | One admin agrees first | apps/mois-des-darons/api/src/boards/boards.controller.ts:69 | `.use('*', requireAdmin)` | PASS |
| A03 | Changing a published board | The published copy moves only when an admin accepts; `content` is written in one insert | apps/mois-des-darons/api/src/boards/boards.repository.ts:182 | `await executor.insert(boardVersionTable).values({ ...version, content: encodeContent(content) });` | PASS |
| A04 | Changing somebody else's board; a stranger's write | Forbidden, 404 for everyone | apps/mois-des-darons/api/src/boards/boards.service.ts:111 | `if (authorId !== memberId) throw new CompetitionRefusalError('board-not-found');` | PASS |
| A05 | What a board holds | The nine types | apps/mois-des-darons/site/src/components/organisms/BoardDrawing.tsx:15 | `const DRAWING_BY_KIND: DrawingByKind = { text: BoardText, number: BoardFigure, light: BoardLight, shares: BoardShares, bars: BoardBars, line: BoardLines, bubbles: BoardBubbles, heat: BoardHeat, 'bars-3d': BoardBars3d, };` | PASS |
| A06 | An admin's own board | They may accept it: no author check in the decision | apps/mois-des-darons/api/src/boards/boards.service.ts:180 | `const authorId = await lockAuthorId(executor, decidedBoardId); if (authorId === null) throw new CompetitionRefusalError('board-not-found');` | PASS |
| A07 | Reason with a refusal | None stored; the author sees `Refusé` | apps/mois-des-darons/api/src/boards/board-view.core.ts:86 | `isLastVersionRefused: isAuthor && isLastVersionRefused(versionsOfBoard),` | PASS |
| A08 | Telling the admins | The list, waiting first. `grep -rn notif api/src/boards` prints nothing | apps/mois-des-darons/site/src/components/organisms/board-list.core.ts:22 | `waiting: 0,` | PASS |
| A09 | After 31 January | Every write refused first | apps/mois-des-darons/api/src/boards/boards.service.ts:118 | `assertCompetitionIsOpen(actor.now); await insertBoard({ id, authorId: actor.memberId, draft: content, createdAt: actor.now });` | PASS |
| A10 | Deleting a board | Its author, while nothing is published, with a confirmation | apps/mois-des-darons/api/src/boards/boards.service.ts:163 | `if (isPublished) throw new CompetitionRefusalError('board-published');` | PASS |
| A11 | Fitting a board on a screen | 8 cells | apps/mois-des-darons/domain/input-bounds.core.ts:38 | `boardCells: { minimum: 1, maximum: 8 },` | PASS |
| A12 | Where the numbers are computed | In the browser, from the three reads | apps/mois-des-darons/site/src/lib/board-data/board-facts.core.ts:44 | `if (task === undefined \|\| isRefused) return [];` | PASS |
| A13 | Who can be picked as a member | Every account, in `GET /api/boards` | apps/mois-des-darons/api/src/boards/boards.service.ts:70 | `listBoardMembers(),` | PASS |
| A14 | Drawing the charts | SVG by hand. The lockfile and every `package.json` are absent from the diff | apps/mois-des-darons/site/src/components/atoms/HeatDrawing.tsx:13 | `<svg role="img" aria-label={label} width={size.width} height={size.height} fontSize={labelSize}>` | PASS |
| A15 | Storing a board | One JSON text checked by zod at read | apps/mois-des-darons/api/src/boards/boards.repository.ts:38 | `return boardContentSchema.safeParse(parseJson(stored)).data ?? null;` | PASS |
| A16 | What `Proposer` freezes | What is on screen, saved and frozen in one transaction | apps/mois-des-darons/api/src/boards/boards.service.ts:149 | `await saveLockedDraft(executor, boardId, content, actor.now); await replaceWaitingVersions(executor, boardId); await insertVersion(executor, { id: versionId, boardId, content, submittedAt: actor.now });` | PASS |
| A17 | Reaching the boards before January | A row of the countdown | apps/mois-des-darons/site/src/components/organisms/CountdownPanel.tsx:68 | `title={t('screen.boards')}` | PASS |
| A18 | Naming a board | At `Créer`, in a sheet with one field | apps/mois-des-darons/site/src/components/organisms/BoardList.tsx:81 | `<CreateBoardForm` | PASS |
| A19 | Which version a row of the list shows | The one its state names | apps/mois-des-darons/site/src/components/organisms/board-list.core.ts:41 | `if (board.waiting !== null) return { state: 'waiting', content: board.waiting.content }; if (board.isLastVersionRefused) return { state: 'refused', content: board.draft }; if (board.published !== null) return { state: 'published', content: board.published }; return { state: 'draft', content: board.draft };` | PASS |
| A20 | Order of the list | Refusals, published, drafts, newest first in each | apps/mois-des-darons/site/src/components/organisms/board-list.core.ts:75 | `.toSorted((left, right) => RANK_BY_STATE[left.state] - RANK_BY_STATE[right.state]);` | PASS |
| A21 | Drawing of a board in the list | With its free cells | apps/mois-des-darons/site/src/components/organisms/board-list.core.ts:48 | `const freeCells = INPUT_BOUNDS.boardCells.maximum - countCells(components);` | PASS |
| A22 | Switching between versions | A switch | apps/mois-des-darons/site/src/components/organisms/BoardView.tsx:54 | `<VersionSwitch version={version} versions={versions} onChange={onVersionChange} />` | PASS |
| A23 | Chart and values, enlarged | Both in one sheet | apps/mois-des-darons/site/src/components/organisms/BoardComponentSheet.tsx:70 | `{readValues === null ? null : ( <BoardValues values={readValues(position, focusedKey)} onOpen={onFocus} /> )}` | PASS |
| A24 | Telling eight lines apart; what a touch reaches | A touch focuses one series, and a second lets it go | apps/mois-des-darons/site/src/components/organisms/BoardComponentSheet.tsx:40 | `setFocusedKey((current) => (current === key ? null : key));` | PASS |
| A25 | Percentage without a goal | `Sans objectif` | apps/mois-des-darons/site/src/lib/board-data/board-measures.core.ts:22 | `if (goalByMember.size === 0) return null;` | PASS |
| A26 | What a light compares | The rounded value shown | apps/mois-des-darons/site/src/lib/board-data/board-reading.core.ts:38 | `isOn: value !== null && HOLDS_BY_COMPARISON[light.comparison](value, light.threshold),` | PASS |
| A27 | Rounding the percentage of the goal | Down | apps/mois-des-darons/site/src/lib/board-data/board-measures.core.ts:56 | `if (measure === 'goal-share') return Math.floor(value);` | PASS |
| A28 | Look of a light | A bulb, brick or grey | apps/mois-des-darons/site/src/components/atoms/Lamp.tsx:9 | `on: { icon: 'lit', disc: 'bg-brick text-paper ring-4 ring-heat-1', label: 'text-ink' }, off: { icon: 'unlit', disc: 'bg-sunk text-ink-mute ring-1 ring-line', label: 'text-ink-mute' },` | PASS |
| A29 | Title a component left empty | Measure, groupings and filters | apps/mois-des-darons/site/src/lib/board-data/board-wording.core.ts:163 | `...component.filters.flatMap((filter) => describeFilter(filter, data, translate)),` | PASS |
| A30 | Version a board opens on | The one its row showed | apps/mois-des-darons/site/src/components/organisms/board-faces.core.ts:67 | `VERSION_BY_LISTED_STATE[selectListedFace(board).state];` | PASS |
| A31 | Size of a text or a number | The largest that fits, never under 12 px, 28 px for a plain text | apps/mois-des-darons/site/src/components/atoms/PosterText.tsx:4 | `const LARGEST_READING_PIXELS = 28;` | PASS |
| A32 | More than 8 tasks or members | The 7 largest and `Autres`, over the whole slider | apps/mois-des-darons/site/src/lib/board-data/board-series.core.ts:87 | `.slice(0, isEachColored ? SERIES_COLORS.length : NAMED_BESIDE_THE_OTHERS)` | PASS |
| A33 | Order of bars that carry a name; rows and columns with names | Largest first, time in its own order | apps/mois-des-darons/site/src/lib/board-data/board-series.core.ts:118 | `return (ORDERED_DIMENSIONS.has(weighing.dimension) ? weighed : sortHeaviestFirst(weighed)).map(` | PASS |
| A34 | A name too long for its bar | Beside when every name fits, else above its bar | apps/mois-des-darons/site/src/components/atoms/named-bars-drawing.utils.ts:54 | `const isBeside = nameWidth <= size.width * MOST_NAME_SHARE;` | PASS |
| A35 | Reading a value on bars | The value on each bar, the axis only when it has no room | apps/mois-des-darons/site/src/components/atoms/columns-drawing.utils.ts:35 | `const roomForACap = measureText(writeValue(top), labelSize) + labelSize; const isCapped = roomForACap <= size.width / categories.length; const { left, baseline, namesBaseline, ticks, tickTexts, placeValue } = isCapped ? placeCappedPlot(plot)` | PASS |
| A36 | What a legend says | A value beside each cumulated line, none beside the others | apps/mois-des-darons/site/src/components/organisms/board-chart.core.ts:80 | `if (!isCumulative) {` | PASS |
| A37 | Order of a legend | Largest first, `Autres` last | apps/mois-des-darons/site/src/components/organisms/board-chart.core.ts:43 | `...byRank.filter(({ group }) => group.color !== 'other'), ...byRank.filter(({ group }) => group.color === 'other'),` | PASS |
| A38 | Parts worth nothing | Left out of shares and stacked bars, kept as a line | apps/mois-des-darons/site/src/lib/board-data/board-series.core.ts:109 | `({ hasFacts }) => kind === 'line' \|\| hasFacts,` | PASS |
| A39 | Values of a chart in colours | One row each, `Autres` opens | apps/mois-des-darons/site/src/lib/board-data/board-values.core.ts:102 | `tapEffect: group.color === 'other' ? 'open' : 'pick',` | PASS |
| A40 | Values of a number or a light | One for each position of the slider | apps/mois-des-darons/site/src/lib/board-data/board-values.core.ts:49 | `function prepareFigures( component: FigureComponent, data: BoardData, writing: ValuesWriting, ): ValuesReader \| null { const { slider, measure } = component; if (slider === null) return null; const { dimension } = slider; const table = { headings: [writing.nameDimension(dimension), writing.nameMeasure(measure)], rows: listSliderPositions(component, data).map((value, position) => composePlainRow(writing.nameValue(dimension, value), value, [ writing.writeFigure(measure, readFigure(component, data, position)),` | PASS |
| A41 | Pace of a play | 8 s, 250 ms to 1 s for time, 1 s for a name | apps/mois-des-darons/site/src/lib/board-data/board-slider.core.ts:40 | `Math.max(SHORTEST_STEP_MILLISECONDS, WHOLE_PLAY_MILLISECONDS / positionCount),` | PASS |
| A42 | Enlarging while a slider plays or has moved | It goes on: the tile and its sheet share one slider | apps/mois-des-darons/site/src/components/organisms/BoardTile.tsx:27 | `const sliderBar = <TileSliderBar slider={slider} data={data} />;` | PASS |
| A43 | Slider with one position | Hidden | apps/mois-des-darons/site/src/lib/board-data/board-slider.core.ts:51 | `if (positions.length < FEWEST_POSITIONS_TO_SLIDE) return null;` | PASS |
| A44 | Component with a slider, before anybody moves it | The last position | apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts:20 | `const position = Math.min(picked ?? lastPosition, lastPosition);` | PASS |
| A45 | A slider that moves its own axis (line, bars) | The drawing stops, the axis stays whole | apps/mois-des-darons/site/src/lib/board-data/board-series.core.ts:160 | `const reached = slider?.dimension === x ? selectReachedValues(component, data, position) : null;` | PASS |
| A46 | Names of the bubbles | Beside or tied by a line, the rest counted | apps/mois-des-darons/site/src/components/atoms/bubbles-drawing.utils.ts:92 | `const rest = hidden === 0 ? [] : [writeRest(hidden)];` | PASS |
| A47 | A bubble with no success | Left out | apps/mois-des-darons/site/src/lib/board-data/board-bubbles.core.ts:33 | `if (own.facts.length === 0 \|\| across === null \|\| upward === null \|\| area === null) return null;` | PASS |
| A48 | Titles of the bubble axes | The measures, and the size | apps/mois-des-darons/site/src/components/organisms/BoardBubbles.tsx:42 | `sizeTitle={wording.nameBubbleSize(component.size)}` | PASS |
| A49 | Reading a value on a heat map | In each cell where every one fits, else a key; 0 stays blank | apps/mois-des-darons/site/src/components/atoms/heat-drawing.utils.ts:131 | `const isWritten = isValued && value > 0;` | PASS |
| A50 | Long names under a heat map | On two lines | apps/mois-des-darons/site/src/components/atoms/heat-drawing.utils.ts:66 | `mostLines: size.height < TWO_LINES_FROM ? 1 : MOST_LINES,` | PASS |
| A51 | Names around 3D bars | In two lists beside it | apps/mois-des-darons/site/src/components/atoms/bars-3d-drawing.utils.ts:168 | `function placeSideNames(` | PASS |
| A52 | Turning 3D bars | A full turn | apps/mois-des-darons/site/src/components/atoms/bars-3d-drawing.utils.ts:62 | `export function wrapAngle(angle: number): number { return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN; }` | PASS |
| A53 | Colour of 3D bars | The steps of the heat map, with their key | apps/mois-des-darons/site/src/components/atoms/Bars3dDrawing.tsx:47 | `<g key={key} className={selectHeatClass(heatStep)}>` | PASS |
| A54 | Heat map or 3D bars whose slider moves their axis | Blank past the slider | apps/mois-des-darons/site/src/lib/board-data/board-crossing.core.ts:48 | `if (!reachedRows.has(row) \|\| !reachedColumns.has(column)) return null;` | PASS |
| A55 | Where a colour is offered | Never a day or an hour; bars only for additive measures | apps/mois-des-darons/domain/board-rules.core.ts:83 | `export function isColorAllowed(color: Dimension \| null, axis: Dimension): boolean { return color !== axis && !DIMENSIONS_WITH_TOO_MANY_VALUES_TO_COLOR.has(color); }` | PASS |
| A56 | Two devices of one author | The last save is kept: one unconditional update of the draft | apps/mois-des-darons/api/src/boards/boards.repository.ts:111 | `.set({ draft: encodeContent(draft), updatedAt: now }) .where(and(eq(boardTable.id, boardId), eq(boardTable.authorId, authorId)))` | PASS |
| A57 | What an admin gets back after refusing a board never published | None | apps/mois-des-darons/api/src/boards/boards.service.ts:102 | `return reading.kind === 'visible' ? reading.board : null;` | PASS |
| A58 | What a filter may hold | The values of its dimension | apps/mois-des-darons/domain/board-rules.core.ts:35 | `export const CLOSED_DIMENSION_VALUES = {` | PASS |
| A59 | Heat map with room for one row | The row alone | apps/mois-des-darons/site/src/components/atoms/heat-drawing.utils.ts:76 | `const canWriteRest = room >= line + labelSize; const isRestWritten = rows.hidden > 0 && canWriteRest;` | PASS |
| A60 | Accepting on a phone | Named buttons under the board | apps/mois-des-darons/site/src/components/organisms/BoardDecision.tsx:43 | `{t('boards.accept')}` | PASS |
| A61 | Where `Proposer` sits | Beside its name | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:117 | `<ProposeBoardButton` | PASS |
| A62 | `Proposer` when the last copy says the same | Absent | apps/mois-des-darons/site/src/components/organisms/ProposeBoardButton.tsx:16 | `if (step === 'nothing-new') return null;` | PASS |
| A63 | What shows once a board is proposed | The copy that waits | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:83 | `onVersionChange('waiting');` | PASS |
| A64 | `Réessayer` after a proposal that failed | Proposes again | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:91 | `if (isProposalUnsent) propose(); else save(content, null);` | PASS |
| A65 | A decision that comes too late | `Cette proposition a changé entre-temps.` over the current copy or the list | apps/mois-des-darons/site/src/i18n/fr/common.json:75 | `"board-version-decided": "Cette proposition a changé entre-temps.",` | PASS |
| A66 | Where a board is deleted | `Ma version`, a bin beside the name, absent once published | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:113 | `canDelete={canDeleteBoard(board)}` | PASS |
| A67 | Deleting a component | With a confirmation | apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx:87 | `{isRemoving ? ( <ConfirmSheet` | PASS |
| A68 | Adding a component | A `+` in each free cell opens the nine types | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:194 | `change({ type: 'add', id, kind }); setIsAdding(false); onEdit(id);` | PASS |
| A69 | A type too wide for the cells left | Greyed, not hidden | apps/mois-des-darons/site/src/components/organisms/component-editor.core.ts:78 | `export function isKindAvailable(kind: ComponentKind, room: number): boolean { return COMPONENT_CELLS.some((cells) => cells <= room && canTakeCells(kind, cells));` | PASS |
| A70 | Settings kept when the type changes | Remembered until the next setting | apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts:223 | `return { ...wishes, ...shown, ...giveWay(shown, patch) };` | PASS |
| A71 | What a new type does with the dimension chosen | It is placed | apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts:73 | `return { x: 'day', color: second ?? by };` | PASS |
| A72 | Picking in X the dimension in Y or in colour | Swapped | apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts:204 | `if (patch.by === second) return { ...patch, second: by };` | PASS |
| A73 | Title of a component while composing | The automatic one, as a placeholder | apps/mois-des-darons/site/src/components/organisms/ComponentEditor.tsx:47 | `placeholder={automaticTitle === '' ? t('boards.component-title') : automaticTitle}` | PASS |
| A74 | Band under a component of `Ma version` | Two arrows and a pencil | apps/mois-des-darons/site/src/components/organisms/ComposedTile.tsx:45 | `<MoveBar` | PASS |
| A75 | Touching a component of `Ma version` | Edit | apps/mois-des-darons/site/src/components/organisms/ComposedTile.tsx:41 | `action="edit"` | PASS |
| A76 | What an arrow does | Moves on the screen in use, absent when nothing would move | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:73 | `if (findMove(content.components, id, step, columns) === null) return null;` | PASS |
| A77 | Letting every value back in a filter | `Tout` first | apps/mois-des-darons/site/src/components/organisms/ComponentFiltersPanel.tsx:58 | `isKept={countKeptValues(slice, dimension) === 0} onToggle={() => { onChange(clearFilter(slice, dimension));` | PASS |
| A78 | Seeing that a component is filtered | A count on the tab and beside each dimension | apps/mois-des-darons/site/src/components/organisms/ComponentFiltersPanel.tsx:41 | `label: writeFilterLabel(nameDimension(known), countKeptValues(slice, known)),` | PASS |
| A79 | Saving | By itself, a failure shows `Réessayer`, and what was typed is kept | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:60 | `const [draft, setDraft] = useState(() => openDraft(unsaved?.content ?? storedContent));` | PASS |
| A80 | Cumulative at first | On for a line, off for bars | apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts:136 | `isCumulative: wishes.isCumulative ?? true,` | PASS |
| A81 | Condition of a new light | At least 100 points, no text | apps/mois-des-darons/site/src/components/organisms/component-wishes.core.ts:49 | `comparison: '>=', threshold: FIRST_THRESHOLD, onText: '', offText: '',` | PASS |
| A82 | Typing the threshold of a light | One decimal | apps/mois-des-darons/api/src/boards/boards.schema.ts:97 | `.multipleOf(THRESHOLD_STEP),` | PASS |
| A83 | `Ma version` once the month is over | Read only | apps/mois-des-darons/site/src/components/organisms/board-faces.core.ts:40 | `return version === 'draft' && phase !== 'over';` | PASS |
| A84 | Assistants | None, excluded with the reason | apps/mois-des-darons/api/src/mcp/tool-coverage.core.ts:31 | `'* /api/boards/*': COMPOSED_BY_EYE, '* /api/board-versions/*': COMPOSED_BY_EYE,` | PASS |
| A85 | Files to change | `domain/`: types, closed lists, bounds, cell count | apps/mois-des-darons/domain/board-layout.core.ts:4 | `export function countCells(components: readonly Pick<BoardComponent, 'cells'>[]): number {` | PASS |
| A86 | Files to change | `api/src/boards/`: controller, service, repository, schema, INVARIANTS.md | apps/mois-des-darons/api/src/boards/INVARIANTS.md:1 | `# Invariants of mois-des-darons, in 'api/src/boards'` | PASS |
| A87 | Files to change | The two tables | apps/mois-des-darons/api/src/database/migrations/0005_boards.sql:9 | `CREATE TABLE "board_version" (` | PASS |
| A88 | Files to change | `tool-coverage.core.ts`: the exclusions | apps/mois-des-darons/api/src/mcp/tool-coverage.core.ts:17 | `const COMPOSED_BY_EYE = 'A board is composed and judged by eye, on the screen.';` | PASS |
| A89 | Files to change | Seeded boards in every state | apps/mois-des-darons/api/src/__test/test-seed.repository.ts:34 | `await database.insert(schema.boardVersionTable).values(` | PASS |
| A90 | Files to change | `site/src/lib/`: queries, aggregation, navigation | apps/mois-des-darons/site/src/lib/navigation.core.ts:18 | `boards: 'tableaux',` | PASS |
| A91 | Files to change | `site/src/components/`: list, board, composer, drawings | apps/mois-des-darons/site/src/components/organisms/BoardComposer.tsx:45 | `export function BoardComposer({` | PASS |
| A92 | Files to change | `common.json` | apps/mois-des-darons/site/src/i18n/fr/common.json:178 | `"no-goal": "Sans objectif",` | PASS |
| A93 | Files to change | `VOCABULARY.md`: board, component, version of a board | apps/mois-des-darons/VOCABULARY.md:240 | `## Version of a board` | PASS |
| A94 | Analytics | `board_proposed`, and `board_decided` with its outcome; none for opening | apps/mois-des-darons/api/src/boards/boards.service.ts:192 | `recordProductEvent({ event: 'board_decided', outcome });` | PASS |
| A95 | Zero-defect | An unreadable board leaves the list and is reported | apps/mois-des-darons/api/src/boards/boards.service.ts:78 | `for (const boardId of unreadableIds) reportUnexpectedFailure(new UnreadableBoardError(boardId));` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 242 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP` on the 242 changed files | Matches are test titles, one import alias (`ValuesTable as Values`) and `expect.any(String)` | PASS |
| B03 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (docs/standards/01-naming.md:339) | read in full | `- A colour is never a day, an hour or the dimension in X, and bars take one only` at apps/mois-des-darons/domain/INVARIANTS.md:35. The named test, `colours bars only for the measures that add up`, asserts only the second half. Allowing `day` as a colour keeps it green. The first half is held by `never colours by a day, an hour or the dimension in X`, which is not named. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" | read in full | `and identifiers where the dimension is a member, a task or a proposer` at apps/mois-des-darons/domain/INVARIANTS.md:41. The named test covers days, hours and days of the week. Refusing every member identifier keeps it green. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" | read in full | `and stops when a finger takes it or when its component leaves the page` at apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md:82. The named test, `starts over from the last position, and stops once back there`, asserts neither stop. Two other tests of that file do. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (docs/standards/01-naming.md:336) | read in full, then a throwaway test on `useTileSlider` | `A component with a slider reads its last position until somebody moves it.` at apps/mois-des-darons/site/src/lib/board-data/INVARIANTS.md:48. In the editor, move the slider of `Jour` to its first day, then pick `Daron` in `Curseur`: the new slider opens on 0 of 2, not 2. Press play on 24 days, then pick `Daron`: it sits on the last of 3 members and still shows `Pause` 7.4 s later, because the timer keeps the old last position (apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts:33, `const isOver = reached >= lastPosition;`). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B07 | Optimistic rollback (behaviour, no bullet) | throwaway test on `useSaveDraft` | `writeDraft(known, boardId, context.stored),` at apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:115. Stored draft `SERVER`; save `A`, then save `B` while `A` is in flight; both answer 500. The list cache ends on `A`, which the server never stored, instead of `SERVER`, until the next read. What was typed (`B`) is kept apart, so nothing is lost. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B08 | Creation against a list read in flight (behaviour, no bullet) | throwaway test on `useCreateBoard` | `writeBoard(known, board));` at apps/mois-des-darons/site/src/lib/queries/boards.queries.ts:59. A list read sent before the creation answers after it: the cache goes from `[new, old]` to `[old]`, so the board just created leaves the screen until the next read. The save, delete and decide mutations call `cancelQueries`, and this one does not. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed d011c159dc7596bdd6089b76f130405c1621071c --coverage --reporter=verbose` | 0. 120 files, 1031 tests, among them `BoardsPage.test.tsx`, `BoardComposer.test.tsx` and the `board-*` files | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed d011c159dc7596bdd6089b76f130405c1621071c --reporter=verbose` | 0. 28 files, 219 tests, among them `boards.controller.test.ts`, `route-gates.test.ts` and `boards-match-ranking.test.ts` | PASS |
| C03 | @borso-app/mois-des-darons | `scripts/mutate-changed.sh d011c159dc7596bdd6089b76f130405c1621071c apps/mois-des-darons` | 1. `Final mutation score 97.47 under breaking threshold 100`: 25 mutants survived and 71 had no coverage, over 11 files (the list is under this table). CI runs the same script on the pull request (.github/workflows/ci.yml:468) | FAIL (blocking) |
| C04 | @borso-app/mois-des-darons | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0. None missing | PASS |

Mutants that C03 left alive, by file:

| File | Survived | No coverage | Example that passes every test |
|---|---|---|---|
| apps/mois-des-darons/site/src/lib/board-data/board-data.hook.ts | 0 | 28 | whole file, no `board-data.hook.test.tsx` |
| apps/mois-des-darons/site/src/lib/board-data/board-wording.hook.ts | 0 | 20 | whole file, no `board-wording.hook.test.tsx` |
| apps/mois-des-darons/site/src/components/organisms/draft-saving.hook.ts | 0 | 17 | :21 `saveWaiting` emptied; no `draft-saving.hook.test.tsx` |
| apps/mois-des-darons/site/src/components/organisms/tile-slider.hook.ts | 0 | 6 | :14 body emptied; no `tile-slider.hook.test.tsx` |
| apps/mois-des-darons/api/src/__test/test-seed-boards.core.ts | 15 | 0 | :241 `createdAt.getTime() - MILLISECONDS_PER_HOUR`; :193 `.slice(0, -1)` removed; the others are seeded titles, texts and booleans at :124, :127, :135, :140, :146, :162, :165, :217, :222 |
| apps/mois-des-darons/site/src/components/molecules/slider-play.hook.ts | 1 | 0 | :41 `["Stryker was here"]` as the dependencies of `useCallback` |
| apps/mois-des-darons/site/src/components/organisms/board-list.core.ts | 1 | 0 | :52 the id of a free cell emptied, so the keys of the sketch collide |
| apps/mois-des-darons/site/src/lib/element-size.hook.ts | 2 | 0 | :21 `if (false)`; :26 `fitAtEachResize(publish, [])` |
| apps/mois-des-darons/site/src/lib/sideways-drag.hook.ts | 2 | 0 | :7 `useRef(true)`; :9 `release` emptied, so a drag goes on after the finger lifts |
| apps/mois-des-darons/site/src/lib/text-fit.adapter.ts | 2 | 0 | :17 the height check replaced by `true`; :28 `fitAtEachResize(fit, [])` |
| apps/mois-des-darons/site/src/lib/wide-screen.hook.ts | 2 | 0 | :7 and :9 the event name `''` |

The component tests do drive the four uncovered hooks, and C01 passes on them. The mutation run reads only `*.core`, `*.utils`, `*.adapter` and `*.hook` tests (apps/mois-des-darons/vitest.mutation.config.ts), and `docs/standards/10-testing.md:8` asks each changed hook to survive through its sibling test.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Happy 1: opens `Tableaux`, touches `Créer`, names the board | `creates a board once it has a name, then opens it` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:313; `expect(listSentBodies()).toEqual(['{"name":"Lève-tôt","components":[]}']);` (:324) | PASS |
| D02 | Happy 2: a free cell, then a type | `adds a component once its kind is picked` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:141; `expect(saved.at(-1)?.components).toMatchObject([{ kind: 'bars', x: 'member', y: 'points' }]);` (:153) | PASS |
| D03 | Happy 2: nine types | `starts ready to draw, whatever its kind` at apps/mois-des-darons/site/src/components/organisms/component-wishes.core.test.ts:74; `expect(added.filter((one) => !isBoardComponentAllowed(one))).toEqual([]);` (:76) | PASS |
| D04 | Happy 3: X, a measure, a colour | `chooses what a chart puts in X, in Y and in colour` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:171; `buildBars({ id: 'bars', x: 'day', color: 'member', isCumulative: true }),` (:178) | PASS |
| D05 | Happy 4: values kept with filters | `keeps only some friends, then everyone again` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:196; `{ ...number, filters: [{ dimension: 'member', values: ['m1'] }] },` (:203) | PASS |
| D06 | Happy 5: a slider on any dimension | `shows one point alone on any dimension` at apps/mois-des-darons/domain/board-rules.core.test.ts:104; `).toEqual(EVERY_DIMENSION);` (:107) | PASS |
| D07 | Happy 5: day or hour, up to that point or alone | `keeps the successes up to the position, or those of the position alone` at apps/mois-des-darons/site/src/lib/board-data/board-slider.core.test.ts:104; `expect(listPoints(UNTIL_A_DAY, 1)).toEqual([1, 2]);` (:105) | PASS |
| D08 | Happy 5: a button plays it | `starts over from the last position` at apps/mois-des-darons/site/src/components/molecules/slider-play.hook.test.tsx:66; `expect(read()).toBe('2/2 still');` (:73) | PASS |
| D09 | Happy 6: the draft saves itself | `writes a text once the typing rests` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:251; `expect(saved.map(({ components }) => components)).toEqual([[{ ...text, text: 'Bravo' }]]);` (:257) | PASS |
| D10 | Happy 6: only its author sees it | `creates a draft its author reads back, and nobody else` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:102; `expect(await readListText(browser)).not.toContain(FIRST.name);` (:114) | PASS |
| D11 | Happy 7: `En attente` to the author and the admins | `saves and freezes what the author had on screen` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:184; `waiting: { versionId, content: SECOND },` (:189) | PASS |
| D12 | Happy 7: and to nobody else | `saves and freezes what the author had on screen` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:184; `expect((await readBoardList(member.browser)).boards).toEqual([]);` (:196) | PASS |
| D13 | Happy 8: accepted, every member sees it | `publishes an accepted copy to every member` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:237; `expect(await readOnlyBoard(member.browser)).toMatchObject({` (:243) | PASS |
| D14 | Happy 8: refused | `takes a refused board nobody published` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:251; `isLastVersionRefused: true,` (:259) | PASS |
| D15 | Happy 9: the published one stays until a later one is accepted | `never moves the published copy` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:263; `expect((await readOnlyBoard(member.browser))?.published).toEqual(FIRST);` (:266) | PASS |
| D16 | Happy 9: then it is replaced | `replaces the published copy once an admin accepts` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:278; `expect((await readOnlyBoard(member.browser))?.published).toEqual(SECOND);` (:282) | PASS |
| D17 | Data: the successes the ranking counts | `gives each member the points of the ranking` at apps/mois-des-darons/test/boards-match-ranking.test.ts:39; `expect(counted).toEqual(ranking.map(({ points }) => points));` (:46) | PASS |
| D18 | Data: of adopted tasks | `leaves out a success whose task is not read yet` at apps/mois-des-darons/site/src/lib/board-data/board-facts.core.test.ts:48; `expect(buildBoardFacts([buildSuccess()], [])).toEqual([]);` (:49) | PASS |
| D19 | Data: each dimension | `gives a success the value it has in each dimension` at apps/mois-des-darons/site/src/lib/board-data/board-facts.core.test.ts:28; `proposer: 'perceuse',` (:39) | PASS |
| D20 | Data: Paris days and hours | `reads the day and the hour in Paris` at apps/mois-des-darons/site/src/lib/board-data/board-facts.core.test.ts:52; `expect(newYear).toMatchObject({ day: '2027-01-01', weekday: '5', hour: '0' });` (:57) | PASS |
| D21 | Data: each measure | `counts a group of successes in each measure` at apps/mois-des-darons/site/src/lib/board-data/board-measures.core.test.ts:17; `'goal-share': (75 * 100) / 160,` (:22) | PASS |
| D22 | Data: percentage over the members kept, scored or not | `divides by the goal of a member who scored nothing` at apps/mois-des-darons/site/src/lib/board-data/board-measures.core.test.ts:35; `expect(computeMeasure('goal-share', buildBoardData({ facts }))).toBe(25);` (:37) | PASS |
| D23 | Data: a member without a goal leaves its chart | `leaves out a member without a goal` at apps/mois-des-darons/site/src/lib/board-data/board-series.core.test.ts:62; `expect(categories).toEqual(['pantoufle', 'moustache']);` (:64) | PASS |
| D24 | Data: a number says `Sans objectif` | `says that nobody has a goal, rather than 0 %` at apps/mois-des-darons/site/src/lib/board-data/board-wording.core.test.ts:107; `expect(describeFigure('goal-share', null, i18next.t)).toBe('Sans objectif');` (:108) | PASS |
| D25 | Data: a light says `Sans objectif` | `says that nobody has a goal in the place of its text` at apps/mois-des-darons/site/src/lib/board-data/board-wording.core.test.ts:125; `label: 'Sans objectif',` (:127) | PASS |
| D26 | Data: a light compares with ≥, ≤, = | `compares the measure with the threshold` at apps/mois-des-darons/site/src/lib/board-data/board-reading.core.test.ts:46; `expect(byComparison(75)).toEqual([true, true, true]);` (:48) | PASS |
| D27 | Data: it shows one of two texts | `says the text of its state` at apps/mois-des-darons/site/src/lib/board-data/board-wording.core.test.ts:113; `label: 'Pas encore',` (:120) | PASS |
| D28 | Data: it compares the rounded value | `compares the value it shows` at apps/mois-des-darons/site/src/lib/board-data/board-reading.core.test.ts:52; `expect(readLight(light, buildBoardData({ facts }))).toEqual({ value: 10.3, isOn: true });` (:55) | PASS |
| D29 | Data: numbers are live | **structural:** a version stores settings only, and each figure is computed at render from the successes read, `{writeFigure(component.measure, readFigure(component, data, position))}` at apps/mois-des-darons/site/src/components/organisms/BoardFigure.tsx:13 | PASS |
| D30 | Edge: no `+` left at 8 cells | Length is `8 - countCells`, asserted at 0, 5 and 7 cells: `are what the components leave of the eight` at apps/mois-des-darons/site/src/components/organisms/board-draft.core.test.ts:68; `expect(listFreeCellIds(full)).toEqual(['free-0']);` (:72) | PASS |
| D31 | Edge: a size that no longer fits cannot be picked | `refuses a size the kind cannot take` at apps/mois-des-darons/site/src/components/organisms/component-editor.core.test.ts:61; `{ cells: 4, labelKey: 'boards.size.large', isDisabled: true },` (:65) | PASS |
| D32 | Edge: any set of 8 cells fits both grids, 4-cell first on a desktop | `is enough to know that a board fits both grids` at apps/mois-des-darons/domain/board-layout.core.test.ts:54; `expect(lost).toEqual([]);` (:65) | PASS |
| D33 | Edge: shares, text, number and light fit one cell | `lets a $kind take 1, 2 or 4 cells` at apps/mois-des-darons/domain/board-rules.core.test.ts:49; `expect(isBoardComponentAllowed({ ...component, cells })).toBe(true);` (:51) | PASS |
| D34 | Edge: every other chart takes two or four | `lets a $kind take 2 or 4 cells, never one` at apps/mois-des-darons/domain/board-rules.core.test.ts:55; `expect(isBoardComponentAllowed({ ...component, cells: 1 })).toBe(false);` (:56) | PASS |
| D35 | Edge: more than 8 shows the 7 largest and `Autres` | `names the 7 largest past 8 values` at apps/mois-des-darons/site/src/lib/board-data/board-series.core.test.ts:98; `['other', 'a', 'b'],` (:108) | PASS |
| D36 | Edge: a colour never moves while the slider moves | `reads each part at a position, without moving a colour` at apps/mois-des-darons/site/src/lib/board-data/board-series.core.test.ts:187; `['1', 15],` (:199) | PASS |
| D37 | Edge: a colour is never a day or an hour | `never colours by a day, an hour or the dimension in X` at apps/mois-des-darons/domain/board-rules.core.test.ts:80; `expect(listAllowedDimensions((color) => buildLine({ x: 'weekday', color }))).toEqual(colors);` (:82) | PASS |
| D38 | Edge: bars take a colour for points and successes only | `colours bars only for the measures that add up` at apps/mois-des-darons/domain/board-rules.core.test.ts:72; `expect(isBoardComponentAllowed(buildBars({ ...colored, y: 'members' }))).toBe(false);` (:76) | PASS |
| D39 | Edge: a name too long goes above its bar | `puts a long name on its own line` at apps/mois-des-darons/site/src/components/atoms/named-bars-drawing.utils.test.ts:64; `expect(bars[0]).toMatchObject({ x: 0, y: 16, width: 200, height: 25 });` (:72) | PASS |
| D40 | Edge: a day of the week shortens | `shortens the days of the week` at apps/mois-des-darons/site/src/components/atoms/axis-names.utils.test.ts:126; `expect(readTexts(planColumnNames(WEEKDAY_AXIS, { ...limits, width: 280 }))[0]).toBe('Lun.');` (:127) | PASS |
| D41 | Edge: `Aucune réussite` in a chart | `says the filters leave no success` at apps/mois-des-darons/site/src/lib/board-data/board-series.core.test.ts:211; `expect(explain(buildBars({ filters }))).toBe('no-success');` (:213) | PASS |
| D42 | Edge: a number shows 0 | `is 0 when the filters keep no success` at apps/mois-des-darons/site/src/lib/board-data/board-reading.core.test.ts:22; `expect(readFigure(buildNumber({ filters }), MONTH)).toBe(0);` (:24) | PASS |
| D43 | Edge: the scale stays still, bars and lines | `keeps the scale of the highest position` at apps/mois-des-darons/site/src/lib/board-data/board-series.core.test.ts:57; `expect(composeSeriesFrame(buildBars({ x: 'task', slider }), MONTH).top).toBe(30);` (:59) | PASS |
| D44 | Edge: the scale stays still, heat maps and 3D bars | `keeps the scale of the highest position` at apps/mois-des-darons/site/src/lib/board-data/board-crossing.core.test.ts:41; `expect(composeCrossingFrame(component, MONTH).top).toBe(37);` (:44) | PASS |
| D45 | Edge: the scale stays still, bubbles | `keeps the scale of the highest position` at apps/mois-des-darons/site/src/lib/board-data/board-bubbles.core.test.ts:25; `expect(composeBubblesFrame(buildBubbles({ slider }), MONTH).top).toEqual({` (:27) | PASS |
| D46 | Edge: composed and proposed before 1 January (every endpoint test runs on 28 December) | `saves the proposal once when the first commit loses a conflict` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:224; `expect((await askProposal(author.browser, board.id)).status).toBe(201);` (:228) | PASS |
| D47 | Edge: its charts are empty then | `has no day before January` at apps/mois-des-darons/site/src/lib/board-data/board-facts.core.test.ts:92; `expect(read('2026-12-24T11:00:00.000Z').days).toEqual([]);` (:93) | PASS |
| D48 | Edge: a member with neither goal nor success can be picked | `names every member oldest first` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:157; `describeMember(member.member, null),` (:163) | PASS |
| D49 | Edge: an admin's own board waits, and they may accept it | `lets an admin accept their own board` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:294; `published: buildBoardContent(),` (:299) | PASS |
| D50 | Edge: a new copy replaces the one that waits | `replaces the copy that waits` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:211; `expect(await listOutcomes()).toEqual(['replaced', null]);` (:221) | PASS |
| D51 | Edge: a refused copy never touches the published one | `never moves the published copy` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:263; `published: FIRST,` (:272) | PASS |
| D52 | Edge: published board and newer draft, both readable | `switches between the published board and the version of its author` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:545; `expect(screen.getByRole('heading', { name: 'Le point du matin' })).toBeTruthy();` (:553) | PASS |
| D53 | Edge: two devices, the last save is kept | `keeps the last save` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:119; `[board.id, SECOND.name],` (:128) | PASS |
| D54 | Error: no name or no component, the button stays disabled | With `selectProposalStep` cases at board-actions.core.test.ts:12; `proposes no board without a name or a component` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:694; `expect(button.disabled).toBe(true);` (:698) | PASS |
| D55 | Error: no name or no component, the API refuses | `needs a name and a component` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:200; `'value-out-of-range',` (:206) | PASS |
| D56 | Error: a decision on a replaced copy is refused | `replaces the copy that waits` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:211; `'board-version-decided',` (:219) | PASS |
| D57 | Error: a decision another admin took is refused | `lets one of two decisions through` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:359; `await expectRefusal(refusal, 409, 'board-version-decided');` (:369) | PASS |
| D58 | Error: the screen loads the current one | `shows the copy that replaced the one an admin was deciding on` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:623; `expect(await screen.findByRole('heading', { name: 'Qui dort encore ?' })).toBeTruthy();` (:635) | PASS |
| D59 | Error: a member decides, 403 | `refuses a member, the author included` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:304; `await expectRefusal(await askDecision(browser, versionId, true), 403, 'admin-required');` (:308) | PASS |
| D60 | Error: a write on the board of somebody else, 404, admin or not | `answers a member and an admin alike` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:342; `await expectRefusal(response, 404, 'board-not-found');` (:350) | PASS |
| D61 | Error: the list never holds a hidden board | `hides a waiting board from a member` at apps/mois-des-darons/api/src/boards/board-view.core.test.ts:95; `expect(projectBoard(BOARD, [WAITING_VERSION], MEMBER)).toEqual({ kind: 'hidden' });` (:96) | PASS |
| D62 | Error: its address opens the list | `shows the list for the address of a board` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:306; `expect(await screen.findByRole('button', { name: /Le point du matin/u })).toBeTruthy();` (:309) | PASS |
| D63 | Error: a setting outside the closed lists | `takes every kind of component` at apps/mois-des-darons/api/src/boards/boards.schema.test.ts:50; `expect(isAccepted({ ...buildNumber(), kind: 'gauge' })).toBe(false);` (:61) | PASS |
| D64 | Error: more than 8 cells | `refuses a ninth cell` at apps/mois-des-darons/api/src/boards/boards.schema.test.ts:108; `expect(isAccepted(...wide, buildText())).toBe(false);` (:111) | PASS |
| D65 | Error: a text too long | `trims the texts, and refuses` at apps/mois-des-darons/api/src/boards/boards.schema.test.ts:68; `expect(isAccepted(buildText({ text: 'a'.repeat(121) }))).toBe(false);` (:78) | PASS |
| D66 | Error: every write refused from 1 February | `refuses each write after the end` at apps/mois-des-darons/test/route-gates.test.ts:146; `expect(answers).toEqual(expectOnEach(routes, '409 competition-over'));` (:151) | PASS |
| D67 | Error: "le mois est terminé" | `keeps the name typed when the creation is refused` at apps/mois-des-darons/site/src/routes/BoardsPage.test.tsx:338; `expect((await screen.findByRole('alert')).textContent).toBe('Le mois est terminé.');` (:343) | PASS |
| D68 | Error: saving fails, the board says so | `keeps what the network refused` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:310; `expect((await screen.findByRole('alert')).textContent).toContain('Pas de réseau');` (:316) | PASS |
| D69 | Error: and keeps what was typed | `keeps what the network refused` at apps/mois-des-darons/site/src/components/organisms/BoardComposer.test.tsx:310; `expect(screen.getByLabelText<HTMLInputElement>('Nom').value).toBe('Il dort');` (:317) | PASS |
| D70 | Test strategy: points without filters equal the ranking | `gives the group and each day` at apps/mois-des-darons/test/boards-match-ranking.test.ts:49; `ranking.reduce((total, { points }) => total + points, 0),` (:52) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createBoard` → `insertBoard` (apps/mois-des-darons/api/src/boards/boards.service.ts:119) | Check-then-write | No rule depends on rows read: `await insertBoard({ id, authorId: actor.memberId, draft: content, createdAt: actor.now });` with a fresh `randomUUID()`. The spec sets no limit of boards a member | PASS |
| E02 | `saveDraft` → `didSaveOwnDraft` (apps/mois-des-darons/api/src/boards/boards.repository.ts:103) | Check-then-write | One conditional update: `.where(and(eq(boardTable.id, boardId), eq(boardTable.authorId, authorId)))` with `.returning(…)`, whose empty answer is the 404 (apps/mois-des-darons/api/src/boards/boards.service.ts:131). The last save wins, as the spec decides | PASS |
| E03 | `proposeBoard` (apps/mois-des-darons/api/src/boards/boards.service.ts:135) against a decision | Check-then-write, one waiting version | The board row is locked, then written by `saveLockedDraft`, so two writers conflict on it under both isolation levels. `never publishes a copy its author is replacing` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:373, `toEqual(['accepted', 'replaced', null])` | PASS |
| E04 | `proposeBoard` against itself, from two devices | Concurrent proof | No test sends two proposals at once. If a later change writes the board row after `insertVersion` and drops the lock, two simultaneous `POST /api/boards/:id/versions` could leave two rows with `outcome` null (inferred from the code), and no test would say so. The code is right today: a throwaway test sent two proposals behind one held lock, then 8 through `Promise.all`, all on one board, and one row was waiting at the end. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| E05 | `deleteBoard` (apps/mois-des-darons/api/src/boards/boards.service.ts:157) | Check-then-write, never once published | `hasPublishedVersion` is read after `lockOwnBoard`, and both this delete and `touchBoard` write the board row. `never deletes a board an admin has just published, nor publishes a deleted one` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:396, `await expectRefusal(deletion, 409, 'board-published');` | PASS |
| E06 | `decideVersion` → `hasClaimedVersion` (apps/mois-des-darons/api/src/boards/boards.repository.ts:206) | Check-then-write, decided once | `.where(and(eq(boardVersionTable.id, versionId), isNull(boardVersionTable.outcome)))` with `RETURNING`. `lets one of two decisions through` at apps/mois-des-darons/api/src/boards/boards.controller.test.ts:359, `await expectRefusal(refusal, 409, 'board-version-decided');` | PASS |
| E07 | `insertSeedMonth` (apps/mois-des-darons/api/src/__test/test-seed.repository.ts:27) | Test route | `does not exist in production` at apps/mois-des-darons/api/src/__test/test-seed.controller.test.ts:170. It erases, then inserts, and holds no rule | PASS |
| E08 | Module-level state of the changed API files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed `api/` files prints nothing. The repository keeps `isStanding`, a constant SQL condition | PASS |

## Blocking findings

- C03 — the mutation gate exits 1: 25 survivors and 71 uncovered mutants over 11 files, four of them hooks with no sibling test.

## Non-blocking findings

- B03 — the colour rule of `domain/INVARIANTS.md` names a test that holds half of it.
- B04 — the filter rule of `domain/INVARIANTS.md` names a test that ignores identifiers.
- B05 — the play rule of `board-data/INVARIANTS.md` names a test that asserts neither stop.
- B06 — a slider keeps its position and its timer when its dimension changes in the editor.
- B07 — two failed saves in a row leave the first one in the list cache as if it were stored.
- B08 — a list read in flight can take a board just created off the screen.
- E04 — two proposals of one board at the same instant have no test.

## Notes

- The core and e2e runs were made once each. The mutation run was made twice: the first stopped because a throwaway file of this review disappeared while Stryker copied the tree, and the second ran to its end on a clean tree. Its result is C03.
- The throwaway tests behind B06, B07, B08 and E04 were deleted, and the tree holds no other change than this report and the friction log.
- Code the spec does not name: `GET /api/boards` also writes `board.conflicting_versions` in its wide event. The plan names it, the spec does not.

## Verdict: FAIL
