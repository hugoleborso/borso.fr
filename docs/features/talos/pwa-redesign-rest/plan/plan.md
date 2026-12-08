# Plan: the brief as a notification, « Talos propose », the Sunday focus and the graph rebuilt

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

This pull request touches one workspace, `apps/talos` (`@borso-app/talos`). On the API side it adds one memory operation (`draft.delete`), one route to delete a draft, one route to read the focus candidates, a `topic` on focus items and a `createdOn` on the graph's nodes and edges, with one migration of two nullable columns. On the site side it rebuilds three screens: « Talos propose », a new `/focus`, and « Graphe ». The brief part changes documents and one schema test only. No dependency is added: `force-graph` 1.52 is already one, and its `linkLineDash` accessor exists (`node_modules/force-graph/dist/force-graph.d.ts:94`).

Two implementers work in sequence. **API first**, since the site's types are inferred from `AppRouter`. Each file below is marked `[API]` or `[site]`. Documents go with the API implementer, except `DESIGN.md`.

Surface read this session: Hono routers with `requireSession`, Zod parsers in `*.core.ts`, Drizzle over DSQL behind `memory_*` tables, `recordPwaChanges` as the one PWA write path (`api/src/memory/memory-pwa.service.ts:62`), TanStack Query modules over the Hono client, React Router 7, i18next with `fr.json` only, Tailwind tokens in `site/src/styles/tokens.css`, Vitest projects `core` and `back-e2e`. No technical sub-skill under `.claude/skills/` covers Drizzle on DSQL, force-graph or React screens, so this plan writes those slices itself.

## Data shapes

| Shape | File | Fields |
|---|---|---|
| `FocusItem` | `domain/focus.core.ts` [API] | gains `topic?: string` through `focusTextSchema.optional()` |
| `FocusCandidate`, `FocusCandidates` | `api/src/focus/focus-candidates.core.ts` [API] | as the spec. `parseFocusCandidates(raw: string \| null): FocusCandidates` |
| `focus.replace` operation | `api/src/memory/memory-changes.schema.ts` [API] | `items[]` gains `topic: shortTextSchema.optional()` |
| `draft.delete` operation | same file [API] | `{ op: z.literal('draft.delete'), slug: slugSchema }` |
| `memory_draft.removed` | `api/src/memory/memory-records.schema.ts` [API] | `boolean('removed')`, nullable, no default |
| `memory_focus_item.topic` | same file [API] | `text('topic')`, nullable |
| `GraphNode`, `GraphEdge` | `domain/graph.core.ts` [API] | each gains `createdOn?: string`. `GraphRelation` gains `createdOn: string` (empty when unknown), pages carry it on `GraphNode` |
| `StoredGraphSource` | `api/src/graph/graph.core.ts` [API] | entities, commitments and relations gain `createdAt: Date` |
| `ProposalCardIntent` | `site/src/components/organisms/proposal-board.core.ts` [site] | `'accept' \| 'open'`, from `options.length` |
| `FocusSelection` | `site/src/components/organisms/focus-choice.core.ts` [site] | `readonly number[]`, candidate indexes in tap order, plus `horizons: ReadonlyMap<number, string>` held beside it |
| `GraphView` | `site/src/components/organisms/graph-views.core.ts` [site] | `'around' \| 'neglected' \| 'topics' \| 'week'`, read from `?view=` with `around` as fallback |
| `Neighbour` | `site/src/components/organisms/around-layout.core.ts` [site] | `{ id; roleKeys: RoleWording[]; dateLine: DateLine \| null; isClosed: boolean; closeness: number \| null; degree: number }` |
| `RoleWording` | same file [site] | `{ key: ParseKeys } \| { raw: string }`, the second for an unknown verb |
| `DateLine` | `site/src/components/organisms/graph-dates.core.ts` [site] | `{ kind: 'since' \| 'span' \| 'until'; since: PartialDate \| null; until: PartialDate \| null }`, `PartialDate = { year; month: number \| null; day: number \| null; isApproximate }` |
| `PlacedNeighbour` | `around-layout.core.ts` [site] | `{ id; x; y; angle; isLabelled }`, and `AroundLayout = { placed: PlacedNeighbour[]; shownCount; totalCount; closedCount; shape: 'ring' \| 'columns' }` |
| `ScatterPoint` | `site/src/components/organisms/neglected-scatter.core.ts` [site] | `{ page; title; label: string \| null; x; y; isBeyondThreshold }` |
| `WeekChange` | `site/src/components/organisms/graph-week.core.ts` [site] | `{ kind: 'page'; day; node } \| { kind: 'link'; day; edge; sourceTitle; targetTitle }` |

## Files by layer

`(new)`, `(changed)` or `(deleted)`. Each new file carries `// @FollowsBlueprint <id>`. A deletion is made once knip reports the file unused, never before.

### API implementer (first)

**Domain**

- `domain/focus.core.ts` and its test (changed) [API]: `topic` on `focusItemSchema`.
- `domain/graph.core.ts` and its test (changed) [API]: `createdOn` carried by `buildGraph` and `projectEdge`, omitted when empty.

**Database**

- `api/src/memory/memory-records.schema.ts` (changed, `schema-dsql-constraints`) [API]: the two columns.
- `api/src/database/migrations/0004_<name>.sql` and `meta/` (new, from `pnpm --filter @borso-app/talos run db:generate`) [API]: two `ALTER TABLE … ADD COLUMN IF NOT EXISTS` statements split by `--> statement-breakpoint`, no `DEFAULT`, no `NOT NULL`. `IF NOT EXISTS` is written by hand after generation, as `apps/last-loop-lepin/api/src/database/migrations/0001_self_punch_columns.sql` does.

**Memory slice**

- `memory-changes.schema.ts` and its test (changed) [API]: `draft.delete`, `focus.replace.items[].topic`.
- `memory-changes.core.ts` and its test (changed) [API]: `draft.delete` maps to object type `draft`.
- `memory-plans.core.ts` and its test (changed) [API]: `planFocusSlots` writes `topic ?? null`; new `planDraftRemoval(before): { after; status: 'updated' \| 'unchanged' }`.
- `memory-record-operations.service.ts` (changed) [API]: `removeDraftOperation` (`findDraft` or `refuseUnknown('draft')`, `unchanged` without writing when already removed); `changeDraftStatusOperation` refuses a removed draft as unknown; `upsertDraftOperation` never writes `removed`.
- `memory-changes.service.ts` (changed) [API]: `'draft.delete': removeDraftOperation` in the dispatch table.
- `memory-write.repository.ts` (changed) [API]: `upsertDraft`'s conflict `set` leaves `removed` out; `upsertFocusItem` writes `topic`.
- `memory-files.repository.ts` (changed) [API]: `listDrafts` filters `or(isNull(removed), eq(removed, false))`.
- `memory-page.service.ts`, `memory-pwa.service.ts` (changed) [API]: a removed draft row renders as `null`, through one pure `isDraftVisible(row)` in `memory-page.core.ts` (changed, with its test).
- `memory-pwa.service.ts` (changed) [API]: `readMemoryFocus` returns `topic`.
- `memory-files.core.ts` and its test (changed) [API]: `STATE_FILES` maps `etat/focus-candidats.json` to `focus_candidats`.
- `api/src/memory/INVARIANTS.md` (changed) [API].

**Drafts slice**

- `drafts.controller.ts` (changed) [API]: `.delete('/:slug', draftSlugValidator, …)`.
- `drafts.service.ts` (changed) [API]: `deleteDraft(slug, now)` reads through `renderMemoryDraft` (null means 404 `draft-not-found`), then `recordPwaChanges('pwa : brouillon supprimé <slug>', [{ op: 'draft.delete', slug }], now)`.
- `drafts.controller.test.ts` (changed, `test-back-e2e`) [API]: deleted, unknown, already deleted; then `GET /api/drafts`, `GET /api/today` `readyDraftCount`, `GET /api/agent/page` on the removed slug.
- `api/src/drafts/INVARIANTS.md` (changed) [API].

**Focus slice**

- `focus-candidates.core.ts` (new, `core-parse-untrusted`) and `focus-candidates.core.test.ts` (new, `test-pure-unit`) [API].
- `focus.service.ts` (changed) [API]: `readFocusCandidates()` calls `readContentFile('etat/focus-candidats.json')`, as `readTopics` does.
- `focus.controller.ts` (changed) [API]: `.get('/candidates', …)`, chained before `.put`.
- `focus.core.ts` and its test (changed) [API]: `StoredFocusItem.topic`, projected when not null.
- `focus.controller.test.ts` (changed) [API]: candidates seeded, missing, unreadable; 404 on POST, PUT, DELETE of `/candidates`; `PUT` then `GET` with `topic`.
- `api/src/focus/INVARIANTS.md` (changed) [API].

**Graph slice**

- `graph.core.ts` and its test (changed) [API]: `projectStoredGraph` sets `createdOn` with `formatParisDate(createdAt)`.
- `graph.controller.test.ts` (changed) [API]: one case reads `createdOn` on a node and an edge.
- `api/src/graph/INVARIANTS.md` (changed) [API].

**Agent, notify, tool budget**

- `api/src/agent/agent.controller.test.ts` (changed) [API]: `draft.delete` (event written, 404, `unchanged`), `draft.status` and `draft.upsert` on a removed draft, `focus.replace` with `topic` read back through `GET /api/focus`.
- `api/src/notify/notify.schema.test.ts` (changed) [API]: the B1 and B4 payloads parse.
- `api/src/mcp/tool-budget.test.ts` (unchanged, run as gate 3).

**Seeds and documents** [API]

- `test/dev-live-seed.json` (changed): the seed of the spec's *Test strategy*. Controller tests write their own rows.
- `VOCABULARY.md`, `CONTRAT.md`, `MEMORY-CONTRACT.md` (changed): V1, V3, V4.

### Site implementer (second)

**Gesture hook**

- `site/src/lib/press-gesture.hook.ts` (changed) [site]: a `hasMovedRef` set in `onPointerMove` when `hasMovedBeyondTolerance`, read by `onClickCapture` like `hasFiredRef`. `site/src/lib/press-gesture.hook.test.tsx` (new, `test-hook-probe`).

**Query layer**

- `site/src/lib/queries/drafts.queries.ts` (changed, `query-optimistic-mutation`) [site]: `useDeleteDraft()` removes the row from `draftKeys.list()`, lowers `readyDraftCount` in `todayKeys.overview()`, restores both on failure, toasts `DRAFT_DELETED_TOAST` without undo.
- `site/src/lib/queries/focus.queries.ts` (changed) [site]: `useFocusCandidates()` (`query-module`), `useReplaceFocus()` (`query-pessimistic-mutation`, invalidates `useFocus`).
- `site/src/lib/queries/mutation-toasts.core.ts` and its test (changed) [site]: `DRAFT_DELETED_TOAST`, `FOCUS_SAVED_TOAST`.
- `site/src/lib/queries/brain.queries.ts` (unchanged): `useGraph(today)` keeps its key.

**Pure files** (each with a sibling test at 100 %, `test-pure-unit`) [site]

- `proposal-board.core.ts` (changed): `selectProposalCardIntent(options)`, `selectProposalLabelKey(slug, category)` with `LEARNING_SLUG_PATTERN = /^\d{4}-\d{2}-\d{2}-appris-/`, `PROPOSAL_SHEET_OPEN_ACTION`.
- `draft-board.core.ts` (changed): `selectReadyDraftsNewestFirst(drafts)`.
- `focus-choice.core.ts` (new, `core-view-projection`): `toggleCandidate(selection, index, limit)`, `selectRequiredCount(candidateCount)`, `selectWeekStart(generatedAt)` (the Monday on or after its day), `buildFocusItems(candidates, selection, horizons)`.
- `focus-topic.core.ts` (changed): `matchFocusTopics` tries `item.topic` against `topic.page` first, the folded title only when `item.topic` is absent.
- `knowledge-graph.core.ts` (changed): `objectif` replaces `objectifs` in both tables (G0.1). The timeline, neighbourhood, hiding and click-intent functions are deleted with `KnowledgeGraph`.
- `graph-views.core.ts` (new, `core-view-intent`): `readGraphView(params)`, `buildGraphHref(view, focus)`.
- `graph-dates.core.ts` (new, `core-parse-untrusted`): `readPartialDate(raw)`, `selectDateLine(edges)`. Formatting stays in `calendar-day.utils.ts` (changed): `formatPartialDate(date, locale)` with `Intl` month `short`, which prints « déc. ».
- `around-layout.core.ts` (new, `core-view-projection`): `selectCentre(graph, focus)`, `matchSearch(nodes, text, degrees)`, `listNeighbours(graph, centreId)`, `selectRole(verb, isCentreSource)`, `placeNeighbours(neighbours, canvas)` with `RING_LIMIT = 12`, `RING_MINIMUM_RADIUS = 70`, `RING_STEP = 7`, `RING_WIDTH_FACTOR = 0.62`, `RING_HEIGHT_FACTOR = 1.15`, `ROW_HEIGHT = 30`, `COLUMN_RESERVED_HEIGHT = 90`, `MINIMUM_ROWS = 4`, `cutLabel(title, neighbourCount)` with `LABEL_LIMIT = 26`, `CROWDED_LABEL_LIMIT = 19`, `CROWDED_THRESHOLD = 13`, `groupByRole(neighbours)`, `listLegendKinds(...)`.
- `neglected-scatter.core.ts` (new, `core-view-projection`): `selectDayAxisEnd(people)` (`max(120, ceil(max / 30) * 30)`), `placeDays(days, end)` (square root), `placeCloseness(closeness)`, `spreadPoints(points)` (11 px), `hideOverlappingLabels(points)` (46 by 13 px, as the prototype), `selectCallList(people)` with `NEGLECT_THRESHOLD_DAYS = 90`, `shortenName(title)`.
- `graph-week.core.ts` (new, `core-view-projection`): `listWeekChanges(graph, today)` with `WEEK_WINDOW_DAYS = 7`, newest first.
- `graph-topics.core.ts` (new, `core-view-projection`): `listTopicPeople(graph, page)` (kind `personne`), `summarizePeople(titles)` (three then `+N`).

**Atoms and molecules** [site]

- `components/molecules/ProposalSwipeCard.tsx` (new, `molecule-presentational`): label line, title, two-line reason, chevron when `open`, the danger layer « Refuser » under it, `usePressGesture({ onSwipeLeft, onLongPress })`, a `button` for the tap.
- `components/molecules/ReadyDraftCard.tsx` (new, `molecule-local-state`): the two buttons, the inline confirmation in `useState`.
- `components/molecules/FocusCandidateCard.tsx` (new, `molecule-presentational`): the rank badge and the date field, the field's `onClick` stopping propagation.
- `components/molecules/GraphChip.tsx`, `KindLegend.tsx`, `NeighbourRow.tsx`, `WeekChangeRow.tsx`, `TopicPeopleRow.tsx` (new, `molecule-presentational`).
- `components/molecules/DateSlider.tsx`, `GraphLegend.tsx` (deleted once knip reports them; Q1).

**Organisms** [site]

- `ProposalBoard.tsx` (changed, `organism-shell`): title « Talos propose », `SegmentedFilter` in `useState('proposals')`, one list container in `min-h-0 flex-1 overflow-y-auto`, as `TodoBoard.tsx` does (`organism-screen-that-cannot-scroll`).
- `PendingProposalList.tsx` (new, `organism-mutation-panel`): pending cards, the hint, the two folded sections moved from `ProposalBoard`.
- `ReadyDraftList.tsx` (new, `organism-mutation-panel`): `useDrafts`, `useDeleteDraft`.
- `PendingProposal.tsx`, `ProposalDecisionForm.tsx` (unchanged): `ProposalView` keeps using them. `PendingProposal` loses its last caller in the list and is deleted only if knip reports it.
- `FocusChoice.tsx` (new, `organism-mutation-panel`) and `site/src/routes/FocusPage.tsx` (new, `route-list-page`); `App.tsx` (changed) adds `<Route path={FOCUS_PATH} …>` inside the shell.
- `KnowledgeGraph.tsx` (deleted) replaced by `GraphScreen.tsx` (new, `organism-shell`: the four-way toggle from `useSearchParams`), `AroundView.tsx` (new, `organism-imperative-bridge`: one `ForceGraph` instance in a ref callback, as today, the layout pushed in by the single `useEffect` the current file already justifies with `lint-exception`), `NeglectedView.tsx` (new, `organism-query-owning`, inline SVG), `TopicsView.tsx`, `WeekView.tsx` (new, `organism-query-owning`). `GraphPage.tsx` (changed) renders `GraphScreen`.
- `site/src/lib/graph-forces.adapter.ts` (changed): keeps the instance type; `arrangeAroundOwner`, `relayout`, `rememberPositions`, `releaseHeldNodes` deleted when unused; new `pinNeighbours(instance, layout)` sets `fx`/`fy` and the `clear` force (push background nodes beyond the ring plus 90).
- `graph-layout.core.ts`, `graph-simulation.core.ts` and their tests (deleted once knip reports them). `selectLinkColorVariable` moves to `around-layout.core.ts` if still used.

**i18n, styles, tests** [site]

- `site/src/i18n/fr.json` (changed): `proposals.board.*`, `drafts.delete.*`, `focus.choice.*`, `graph.view.*`, `graph.role.source.<verb>`, `graph.role.target.<verb>`, `graph.verb.<verb>`, `graph.date.*`, `graph.neglected.*`, `graph.week.*`, `graph.topics.*`, `graph.type.objective` replacing `graph.type.objectives`, with `_one`/`_other` where a count shows. Keys of deleted components removed.
- `site/src/App.test.tsx`, `App.memory.test.tsx` (changed): « Talos propose », `/focus` and the graph cases rewritten.
- `components/molecules/ProposalCard.test.tsx` unchanged; `ProposalBoard.test.tsx` rewritten on the new board.
- `DESIGN.md` (changed): V5.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| B1, B2, B4 | Payload contract, no code | `CONTRAT.md` `/notify` row, `notify.schema.test.ts` two cases | `git diff --stat origin/main -- apps/talos/site/public/sw.js apps/talos/api/src/notify/notify.schema.ts` prints nothing |
| B3 | No brief text on a screen | nothing changes | `grep -rn "TodayBrief" apps/talos/site/src` prints nothing |
| P1.1, P1.2 | Toggle and one scrolling list | `ProposalBoard.tsx` | gate 4 eval on `/proposals` |
| P1.3 | Each list fails alone | `PendingProposalList` and `ReadyDraftList` each own their query and `QueryState` | `App.test.tsx` case with `/api/drafts` answering 500 still shows the proposals |
| P2.2, P2.3 | Label line, « N choix », chevron | `selectProposalLabelKey`, `selectProposalCardIntent` | core test: an `appris` slug of category `construction` reads « Apprentissage » |
| P2.4, P2.5, P2.8 | Tap accepts, or opens when options | `ProposalSwipeCard` `onClick` dispatches on the intent; open uses `navigate(`${PROPOSALS_PATH}/${slug}`)` | component test: a card with options calls no `onDecide`; `App.test.tsx` sees no POST to `/decision` |
| P2.6 | Swipe left refuses | `usePressGesture({ onSwipeLeft })`, `SWIPE_COMMIT_PX` unchanged | component test drives pointer events past and short of 80 px |
| P2.7 | Sheet gains « Ouvrir » | `PROPOSAL_SHEET_OPEN_ACTION` appended to `selectSheetDecisions` actions | core test of the action list |
| P2.10, P2.12 | Folded sections kept, detail unchanged | moved as is into `PendingProposalList` | `git diff origin/main -- ProposalView.tsx` prints nothing |
| P3.1 to P3.5 | Ready drafts, inline confirmation, delete | `selectReadyDraftsNewestFirst`, `ReadyDraftCard`, `useDeleteDraft` | `App.test.tsx`: two taps send one `DELETE /api/drafts/<slug>`; « Annuler » sends none |
| P3.8 | `/drafts` unchanged | not touched | `git diff --stat origin/main -- DraftBoard.tsx DraftView.tsx` prints nothing |
| P4.1, P4.2 | `draft.delete` flags, never deletes | `removeDraftOperation`, `planDraftRemoval` | `grep -n "\.delete(" apps/talos/api/src/memory/*.repository.ts` prints nothing |
| P4.3 | PWA route | `drafts.controller.ts` `.delete`, `deleteDraft` | controller test |
| P4.4 | Removed reads as absent | `listDrafts` filter, `isDraftVisible` in page rendering | controller tests per route |
| P4.5 | `status` 404, `upsert` keeps the flag | `changeDraftStatusOperation`, `upsertDraft` conflict `set` without `removed` | agent controller tests |
| P4.7 | Catalogue grows by `draft.delete(slug)` | derived by `describeOperationCatalogue` | gate 3 |
| F1.1 to F1.3, F1.7 | Candidates read and cleaned | `focus-candidates.core.ts`, `STATE_FILES` | core test per rule; controller 404 cases |
| F1.4, F1.5 | `topic` stored and answered | `focusItemSchema`, `focus.replace` schema, `planFocusSlots`, `upsertFocusItem`, `readMemoryFocus`, `projectStoredFocus` | `PUT` then `GET` round trip; `memory-plans.core.test.ts` empty rank gets `topic: null` |
| F1.6 | Context line unchanged | `memory-context.core.ts` untouched | `git diff --stat origin/main -- apps/talos/api/src/memory/memory-context.core.ts` prints nothing |
| F2.1 | Week start label | `selectWeekStart`, `formatShortDay` | core test with `genere` a Sunday and a Monday |
| F2.3, F2.5 | Tap order, release, fourth tap, enabled button | `toggleCandidate`, `selectRequiredCount` | core tests |
| F2.4 | Date field does not toggle | `onClick` stop on the field in `FocusCandidateCard` | component test |
| F2.6 | Validation writes and opens « Jour » | `buildFocusItems`, `useReplaceFocus`, `navigate('/')` on success | `App.test.tsx` reads the PUT body in rank order with `topic` |
| F2.8 | No page scroll | `FocusChoice` as a flex column, list `min-h-0 flex-1 overflow-y-auto`, button outside it | gate 4 eval on `/focus` |
| F2.9 | No new tab or tile | `AppShell.tsx` untouched | `git diff --stat origin/main -- AppShell.tsx MemoryShortcuts.tsx` prints nothing |
| F3.1 | Topic first, title fallback | `matchFocusTopics` | core test: a topic naming no topic stays neutral even when its title matches one |
| G0.1 | `objectif` fixed | `knowledge-graph.core.ts` | `grep -rn "objectifs" apps/talos/site/src --include=*.ts` prints nothing |
| G1.1, G1.2 | `createdOn` in Paris | `projectStoredGraph` with `formatParisDate` | core test at 23:30 UTC |
| G2.2 | View in the address | `readGraphView`, `buildGraphHref`, `useSearchParams` | `App.test.tsx`: tap « Négligés », then Back shows « Autour de » |
| G2.4 | Slider and kind hiding gone (Q1) | `DateSlider`, `GraphLegend`, timeline functions deleted | `grep -rn "DateSlider\|buildMonthlyTimeline" apps/talos/site/src` prints nothing |
| G3.1, G3.2 | Centre and search | `selectCentre`, `matchSearch` with `foldForSearch` | core tests |
| G3.3 to G3.5, G3.14 | Neighbours, roles, dates, labels | `listNeighbours`, `selectRole`, `selectDateLine`, `formatPartialDate`, `cutLabel` | core tests per direction, per date shape, per cut |
| G3.6, G3.7 | Ring or two columns | `placeNeighbours(neighbours, { width, height })` returns positions; `pinNeighbours` applies them | core test at 5 and 30 neighbours compares positions to the prototype's formulas |
| G3.8, G3.9 | Background faded, closed dashed | `AroundView` node and link accessors read the layout; `linkLineDash` on closed links of X | screenshot in `/visual-validation`; drawn node count equals the API count |
| G3.11, G3.12 | Two chips | `GraphChip` ×2 in `AroundView`, the first a `Link` to `buildPageHref` with the existing long press | `App.test.tsx` follows the first chip's `href` |
| G3.13 | Liste | `groupByRole`, `NeighbourRow` | core test of group order |
| G4.2 to G4.5, G4.8 | Scatter | `neglected-scatter.core.ts`, `NeglectedView` inline SVG with `fill="var(--color-danger)"` | core tests; `grep -n "#[0-9a-f]\{6\}" NeglectedView.tsx` prints nothing |
| G4.6, G5.2, G6.3 | Taps open « Autour de » | `navigate(buildGraphHref('around', slug))` | `App.test.tsx` one per view |
| G5.1 | Topics with people | `listTopicPeople`, `summarizePeople`, `WeatherDot` and the lot 1 weather words | core test |
| G6.1, G6.2 | Week window | `listWeekChanges(graph, today)` | core test with today and today minus 7 |
| X2 | French only | `fr.json` | `grep -rnP "[«»éèàç]" <new .tsx files>` prints nothing |
| X4 | Synthetic data | seed and tests | review of the diff against the seed's names (Alice Martin, Acme, Atlas) |
| V1 to V5 | Documents | the five files | `grep -n "draft.delete\|focus_candidats" apps/talos/MEMORY-CONTRACT.md` prints both |
| V6 | `formats-pwa.md` of the talos repository | (out of scope) the owner relays it | listed under *Before merge* |
| Pattern coherence | One sheet, one swipe, one write path | « Talos propose » reuses `usePressGesture` and `ActionSheet`; no second swipe hook. `draft.delete` goes through `recordPwaChanges` like `draft.status`. The new focus screen writes through the existing `PUT /api/focus`, not a second path | `grep -rn "onPointerMove" apps/talos/site/src/components/molecules/ProposalSwipeCard.tsx` prints nothing |
| Pattern coherence | Graph layout | the force layout around the owner (`graph-layout.core.ts`, `graph-simulation.core.ts`, `RelationTie`) is replaced by the fixed « Autour de » positions plus a weak background force. The `refactor:` commit that deletes them names the property dropped: the whole graph no longer orders pages by closeness rings around the owner's page | commit message review |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A short swipe left, released before 80 px, accepts the proposal and fires the routine | high | `usePressGesture` suppresses the click only after a fired gesture (`onClickCapture` reads `hasFiredRef`, `site/src/lib/press-gesture.hook.ts:93`, read this session), so today a drag released short still clicks. The hook also suppresses the click after any move beyond `hasMovedBeyondTolerance`. `TodoRow` gains the same guard, so a short drag no longer opens a todo's detail. The toast's « Annuler » stays the last net | `press-gesture.hook` test (new, `test-hook-probe`): pointer down, move 20 px, up, then click, no handler called; `/visual-validation` short drag on a card |
| A tap on a proposal with options records an acceptance without option | high | the intent is `open` whenever `options.length > 0`, decided by the pure core; the API also refuses it (`checkDecisionOption`) | core test; `proposals.controller.test.ts` existing 400 case |
| A removed draft still shows somewhere | high | one filter in `listDrafts`, one `isDraftVisible` in page rendering, both paths every reader uses (`grep -rn "findDraft\|listDrafts"` read this session) | controller tests per route of P4.4 |
| The migration fails on DSQL with a `DEFAULT` or two DDL in one transaction | high | nullable columns, no default, `IF NOT EXISTS`, statement breakpoints; null read as not removed | the preview deploy's migration runner fails loudly; `docs/knowledge/dsql-postgres-compat-gaps.md` §3 and §10 |
| `draft.upsert` resurrects a deleted draft | medium | the conflict `set` omits `removed` | agent controller test P4.5 |
| A candidate title the focus schema refuses makes « Valider le focus » fail | medium | F1.3 drops such candidates on read, with the same `focusItemSchema` | core test with a `|` in a title |
| `topic` absent on old focus items breaks the « Jour » match | medium | `topic` optional everywhere, title fallback kept | `focus-topic.core.test.ts` old-item case |
| The whole graph on a phone is slow to settle | medium | the prototype ran the whole memory with `warmupTicks(120)` and `cooldownTicks(150)`; the plan keeps those and pins X and its shown neighbours, so only the background moves | `/visual-validation` screenshot after load; a device-only frame-rate check is a gap under *Validation* |
| The canvas size is 0 on first render, so the column count is wrong | medium | `placeNeighbours` reads the size from the container in the ref callback and a `ResizeObserver`, as `KnowledgeGraph` does; `MINIMUM_ROWS = 4` floors it | core test with height 0 |
| `datalist` suggestions do not show in the installed iOS app | low | the field still centres on validate through `matchSearch`, suggestions are a help only | device-only, listed as a gap under *Validation* |
| `createdOn` is the import day for every imported row | low | the import happened 2026-10-16, outside any later seven-day window | « Semaine » on the preview lists only recent rows |
| `entity.rename` keeps `created_at`, so a renamed page is not « new » | low | accepted: a rename is not a new page | none needed |
| The tool list grows past its budget | low | `draft.delete(slug)` adds about 20 characters to the catalogue | gate 3, `tool-budget.test.ts` |
| A page scrolls at 375 by 812 with longer real data | medium | titles `truncate`, reasons and bodies `line-clamp-2`, lists scroll inside | gate 4 |
| knip leaves dead graph files or a deletion removes something still used | low | delete only what knip reports, after the new screen compiles | pre-push knip, typecheck |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`.
- [ ] No `any`.
- [ ] No abbreviations or one-letter locals outside trivial loop indices (the prototype's `n`, `es`, `it` become `node`, `relations`, `neighbour`).
- [ ] Magic numbers and strings extracted to named constants (the layout constants above, `NEGLECT_THRESHOLD_DAYS`, `WEEK_WINDOW_DAYS`, `LEARNING_SLUG_PATTERN`, the French state keys as `*_FIELD` constants).
- [ ] No prose comments. `borso/no-comments` refuses every comment a machine does not read.
- [ ] Function names describe the result, not the mechanism.
- [ ] Conventional-commit scope is `talos` for every commit.
- [ ] Every pure file ends in `.core.ts` or `.utils.ts`, with a sibling test at 100 % on the four axes, and survives Stryker.
- [ ] One `useEffect` only, the existing `lint-exception` of the force-graph bridge, moved into `AroundView`. Toggles and selections are `useState` or the URL.
- [ ] Every visible string goes through `t()` and `fr.json`, the role tables included.
- [ ] No colour outside `tokens.css`; the SVG uses `var(--color-*)`.
- [ ] Each new file in `apps/` carries `// @FollowsBlueprint <id>` from the lists above.
- [ ] Names follow `VOCABULARY.md`: **topic** for a « sujet », **focus candidate**, **neighbour**, **role**.
- [ ] A `.core.ts` imports no React, no query hook, no `Date.now()`; `now` and `today` are parameters.

## Pre-flight gates

Run, in order, before push.

1. `pnpm --filter @borso-app/talos build`.
2. `pnpm --filter @borso-app/talos run test:e2e api/src/drafts/drafts.controller.test.ts api/src/focus/focus.controller.test.ts api/src/graph/graph.controller.test.ts api/src/agent/agent.controller.test.ts api/src/today/today.controller.test.ts api/src/proposals/proposals.controller.test.ts`. It applies migration `0004` to the local Postgres first.
3. `pnpm --filter @borso-app/talos run test:e2e api/src/mcp/tool-budget.test.ts`.
4. `scripts/dev-server.sh start talos`, then `agent-browser set viewport 375 812`, and on `/proposals` in both toggles, `/focus`, and `/brain/graph` in each view and in « Liste », `agent-browser eval "document.scrollingElement.scrollHeight <= innerHeight"` answers `true`, and `agent-browser errors` prints nothing.
5. The greps of the table above that say « prints nothing », run once on the branch.
6. `/visual-validation docs/features/talos/pwa-redesign-rest/spec/spec.md`.
7. `/technical-validation docs/features/talos/pwa-redesign-rest/spec/spec.md`.
8. human: the owner relays B1, B4 and the `topic` to the talos repository's `formats-pwa.md` (V6). It goes in the pull request's *Before merge* block.

## Open questions / unknowns

- The owner decided Q1, Q2 and Q3 on 2026-12-08. Q1: slider and kind hiding leave. Q3: « Ouvrir » in the long-press sheet. Q2 differs from the first draft: spec row F0 makes the « Focus de la semaine » label on « Jour » a `Link` to `/focus` with a chevron, in `site/src/components/organisms/WeekFocus.tsx` (site implementer), with a component test in `App.test.tsx`.
- No other ambiguity surfaced. The draft deletion uses a flag, not a `DELETE`, because `MEMORY-CONTRACT.md` §1 forbids `DELETE` in memory repositories.

## Missing technical skills

- A `/database` skill for a Drizzle migration on DSQL (nullable `ADD COLUMN IF NOT EXISTS`, breakpoints, the knowledge entry's §10), now needed by three apps.
- A force-graph skill: pinning with `fx`/`fy`, custom forces, canvas labels, the ref-callback bridge and its one justified `useEffect`.
- The layout skill lot 1 asked for, a screen that must not scroll above the tab bar on iOS, now used by six talos screens.
