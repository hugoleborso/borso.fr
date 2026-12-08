# The brief as a notification, « Talos propose », the Sunday focus and the graph rebuilt

This spec is ready for `/technical-conception` once the owner answers the three questions of *Open questions*. Each one names its recommendation, which this spec already follows, so an answer that agrees changes nothing.

The owner decided on 2026-12-07 to redesign the PWA in lots. Lot 1 (PR #464, `docs/features/talos/pwa-redesign-home-todo/`) rebuilt « Jour », Todo and « Mémoire ». This is the rest, in four parts the owner decided and that this spec does not reopen:

1. The brief becomes a notification only. One line, and a tap opens « Jour ».
2. The « Décider » tab becomes « Talos propose ». A tap accepts a proposal, a swipe left refuses it, and a toggle shows the ready drafts, each deletable from the memory with an inline confirmation.
3. A « Focus » screen at `/focus`, opened from the Sunday notification. The owner keeps 3 of the 6 candidates and validates.
4. The « Graphe » rebuilt in four views: « Autour de », « Négligés », « Sujets » and « Semaine ».

The sources are the validated mockups of direction A (functions `propose` and `focus` of the session's `maquettes.html`), the validated graph prototype (`graphe-prototype.html`, whose layout rules, role tables and date format are copied below), and the agent's data contract `docs/formats-pwa.md` of the talos repository (sections `focus_candidats` and « Brouillons »).

The smallest change that meets the goal:

- Part 1 changes no code. It is a payload contract the agent follows, written into `CONTRAT.md`, `VOCABULARY.md` and `formats-pwa.md`.
- Part 2 adds one route and one memory operation, `draft.delete`, with one nullable column, and rebuilds one screen.
- Part 3 adds one read route, one optional field on a focus item with one nullable column, and one screen.
- Part 4 adds one optional field to the graph's nodes and edges, and rebuilds one screen.

The screen rule of lot 1 holds: « rien ne défile, sauf une liste d'éléments du même type ».

## What is true today (read in the code this session)

- N1. The agent sends every push through `POST /api/notify` with its agent token (`api/src/notify/notify.service.ts:13`, `CONTRAT.md:378`). The body is `{ title, message, urgent?, url? }`, with `url` a site path, `/` by default (`notify.schema.ts`, `push.core.ts:24`). The service worker opens `data.url` on a tap (`site/public/sw.js:187`). `/` is « Jour » (`site/src/App.tsx:81`). « Jour » shows no brief since lot 1 (H6.1 of lot 1). The morning state `aujourdhui` carries `une_ligne`, which nothing reads (`CONTRAT.md:194`).
- N2. The « Décider » tab (`ProposalsPage` → `ProposalBoard.tsx`) stacks full proposal cards, each with its reason, its draft and the buttons of `ProposalDecisionForm` (Accepter or one per option, Refuser, Commenter). Decided and expired proposals sit in two folded sections below. Drafts live on `/drafts`, reached from the « Brouillons » tile of « Mémoire ». Nothing deletes a draft. The PWA can only set `envoye` or `abandonne` (`drafts.controller.ts`, `drafts/INVARIANTS.md`).
- N3. The memory forbids `DELETE` and removes by a flag (`MEMORY-CONTRACT.md` §1). `memory_draft` has no flag (`api/src/database/migrations/0001_memory_tables.sql:44`). `memory_todo` has `removed` (`memory-records.schema.ts:34`).
- N4. `PUT /api/focus` writes `focus.replace` through `recordPwaChanges` (`api/src/focus/focus.service.ts:13`). Nothing in the site calls it since lot 1. A focus item is `{ title, why?, horizon? }` (`domain/focus.core.ts`), stored in `memory_focus_item` (`rank`, `title`, `why`, `horizon`). Nothing reads the state `focus_candidats`, and no route opens `/focus` (`App.tsx` routes).
- N5. « Jour » matches a focus item to its topic by folded title only (`site/src/components/organisms/focus-topic.core.ts`).
- N6. The graph (`/brain/graph`, `GraphPage` → `KnowledgeGraph.tsx`) draws every page around the owner's page, with a date slider, a legend whose kinds can be hidden, and a two-hop neighbourhood on tap. `GET /api/graph?date=` answers `{ nodes: { id, title, type, proximity? }[], edges: { source, target, relation, since?, until?, seen?, isClosed }[] }` (`domain/graph.core.ts`). It carries no creation date. `memory_entity`, `memory_commitment` and `memory_relation` each have a `created_at` (`memory.schema.ts:12`, `memory-records.schema.ts`).
- N7. The graph maps the kind `objectifs` to the objective colour and label (`knowledge-graph.core.ts:47`, `:68`). The entity kind is `objectif` (`memory-changes.schema.ts:32`, `MEMORY-CONTRACT.md` §2). So every objective draws grey and reads « Autre » today. This is a defect, and this pull request fixes it (G0).
- N8. `GET /api/relations` answers `toReconnect` (`page`, `title`, `closeness`, `lastContactOn`, `silentDays`) from the state `relations` (`api/src/relations/relations.core.ts`). `GET /api/topics` answers the topics of the state `sujets` (lot 1).
- N9. `usePressGesture` suppresses the click only after a long press or a committed swipe fired (`site/src/lib/press-gesture.hook.ts:93`). A drag released short of 80 px still clicks, so a todo row opens its detail after one. On a card where a tap accepts, that would accept. This pull request fixes it for every row that uses the hook (P2.6).

## Data shape

### Memory state `focus_candidats`, written by the Sunday review, read only

The field names are the agent's (`formats-pwa.md`, « État `focus_candidats` »). The values are synthetic.

```json
{
  "genere": "2026-12-06T18:00:00+01:00",
  "candidats": [
    {"title": "Livrer la revue Atlas", "why": "La revue de jeudi décide du budget 2027.", "horizon": "2026-12-10", "sujet": "second-brain/projets/revue-atlas"},
    {"title": "Reprendre le sport trois fois", "why": "Deux semaines sans séance.", "horizon": "2026-12-13"}
  ]
}
```

The agent writes six candidates. `sujet` is the slug of the topic's page, and may be absent.

### In code

English names, proposed for `VOCABULARY.md` (V1).

```ts
// api/src/focus/focus-candidates.core.ts
interface FocusCandidate {
  title: string;            // title
  why: string | null;       // why
  horizon: string | null;   // horizon, an ISO day
  topic: string | null;     // sujet, a memory slug
}
interface FocusCandidates {
  generatedAt: string | null;   // genere
  candidates: FocusCandidate[]; // candidats, in the order of the state
}

// domain/focus.core.ts: FocusItem gains one optional field
//   topic?: string             the slug of its topic page (the candidate's sujet)

// domain/graph.core.ts: GraphNode and GraphEdge each gain one optional field
//   createdOn?: string         the Paris day of the row's created_at

// api/src/memory/memory-changes.schema.ts: one new operation
//   { op: 'draft.delete', slug }
// and focus.replace items gain topic?: string
```

### Records

One migration, two nullable columns, no default, since DSQL refuses a constraint on `ADD COLUMN` (`docs/knowledge/dsql-postgres-compat-gaps.md` §10):

- `memory_draft.removed` `boolean`, null. Null and `false` both read as « not removed ».
- `memory_focus_item.topic` `text`, null.

### Routes (session required unless named)

| Method | Path | Request | Response |
|---|---|---|---|
| GET | `/api/focus/candidates` | | `FocusCandidates` |
| GET | `/api/focus` | | `Focus`, each item with `topic` when stored |
| PUT | `/api/focus` | `{ items: FocusItem[] }`, items may carry `topic` | `Focus` |
| DELETE | `/api/drafts/:slug` | | `{ ok: true }`; 404 when the draft is unknown or already deleted |
| GET | `/api/graph?date=` | | as today, each node and edge with `createdOn` when known |
| POST | `/api/agent/changes` | gains `draft.delete` and `focus.replace` `items[].topic` | as today |
| POST | `/api/notify` (agent token) | unchanged | unchanged |

## B. The brief becomes a notification

The brief is sent by the agent's morning run in the talos repository, through `POST /api/notify` with its agent token (N1). That run is out of reach of this repository. So this part is a contract both sides follow.

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| B1 | The morning notification is `{ title: "Talos", message: <une_ligne>, url: "/" }`. `message` is the `une_ligne` of the state `aujourdhui` the same run writes, on one line. The agent sends it, once a day, after writing `aujourdhui`. | `CONTRAT.md` `/notify` row names it, V3 |
| B2 | A tap on it opens « Jour ». No code changes for that: `notifySchema` accepts the payload and `sw.js` opens `url`. | `notify.schema.test.ts` gains a case parsing the B1 payload; `git diff origin/main -- apps/talos/site/public/sw.js` prints nothing |
| B3 | No screen shows a brief text for today. « Jour » has none since lot 1. « Historique » still lists the past briefs the journal holds, unchanged. | `grep -rn "TodayBrief" apps/talos/site/src` prints nothing |
| B4 | The Sunday notification of part 3 follows the same contract: `{ title: "Talos", message: "Ton focus de la semaine t'attend", url: "/focus" }`, sent by the Sunday review after it writes `focus_candidats`. | `CONTRAT.md` `/notify` row, `notify.schema.test.ts` case with `/focus` |
| B5 | The talos repository's `formats-pwa.md` describes B1 and B4. The owner relays it, since this repository cannot write there. | listed under *Before merge* of the pull request |

## P. « Talos propose »

Seen at 375 by 812 CSS pixels. The tab keeps its label « Décider » and its badge (`AppShell.tsx` `TABS` unchanged). The screen's title becomes « Talos propose ».

### P1. Layout and toggle

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| P1.1 | Under the title « Talos propose », a two-way toggle « Propositions · N » and « Brouillons · M ». N is the number of pending proposals, M the number of drafts with status `pret`. « Propositions » is selected on every visit. While a list is loading, its label shows without the count. | Screenshot, `SegmentedFilter` state |
| P1.2 | Only the list scrolls. At 375 by 812 with the seed, the document does not scroll, and the title and the toggle stay in place. | `scrollHeight` of the document and of the list container |
| P1.3 | Each list loads on its own query. A failed one shows the existing `QueryState` retry in its place, and the other count still shows. | One route blocked on the dev server |

### P2. Propositions

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| P2.1 | The list shows the pending proposals in today's order (`partitionProposals`: priority, then newest first). Each card shows a small label line, the title, then the reason of « Pourquoi » as plain text cut at two lines. | Screenshot |
| P2.2 | The label line is « Apprentissage » (learning) for a proposal whose slug matches `AAAA-MM-JJ-appris-…` (`formats-pwa.md`, « Propositions groupées »), and otherwise the category label of `selectCategoryLabelKey` (« Action », « Initiative », « Idée », « Logistique », « Construction », « Autre »). | Core test with an `appris` slug of category `construction` |
| P2.3 | A proposal with options (`options.length >= 2`) adds « · N choix » to its label line and a `chevron` icon on its right. | Screenshot of the seeded proposal with three options |
| P2.4 | A tap on a card without options accepts it, through the existing `useDecideProposal` with `{ decision: 'acceptee' }`. The card leaves the list at once, the counts drop by one, and the existing toast « Acceptée : <title> » offers « Annuler », which cancels the decision. | A real tap, then `GET /api/proposals` shows `acceptee` and a routine run is recorded |
| P2.5 | A tap on a card with options does not decide. It opens `/proposals/<slug>`, the existing card with one button per option, Refuser and Commenter. No option is lost or chosen by the tap. | A real tap, the URL after it, the API unchanged |
| P2.6 | A swipe left past 80 px (`SWIPE_COMMIT_PX`) refuses any card, with or without options, through `{ decision: 'refusee' }`. While it moves, a danger-coloured layer under the card reads « Refuser ». A shorter swipe springs back and decides nothing. A swipe right does nothing. The existing toast « Refusée : <title> » offers « Annuler ». | `scripts/phone.sh drag` past and short of the threshold |
| P2.7 | A long press opens the action sheet, as today, with « Discuter », then « Accepter » (only without options) and « Refuser », and a new last action « Ouvrir » that opens `/proposals/<slug>`. That is how the owner reaches the full reason, the draft and « Commenter » of a proposal without options. | A long press with `scripts/phone.sh` |
| P2.8 | A card is one button whose accessible name is « Accepter : <title> », or « Ouvrir : <title> » when it has options. A tap while its own decision is writing does nothing. | Accessibility tree |
| P2.9 | Under the last card, one muted line: « Tap : accepter · glisser à gauche : refuser ». | Screenshot |
| P2.10 | The folded « Expirées (N) » and « Historique (N) » sections stay at the end of the list, as today, with « Revenir sur ma décision ». | Screenshot |
| P2.11 | With no pending proposal, the list says « Rien à décider. Talos repassera ce soir. », and the folded sections still show when they have rows. | Seeded proposals decided |
| P2.12 | `/proposals/<slug>`, the direct link a proposal notification opens, is unchanged. | `git diff origin/main -- apps/talos/site/src/components/organisms/ProposalView.tsx` prints nothing |

### P3. Brouillons

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| P3.1 | The list shows the drafts with status `pret`, newest first by `createdOn`, then by slug. | Core test |
| P3.2 | Each card shows the channel and the recipients on its label line (« Gmail · Alice Martin », with the labels of `selectChannelAppearance`), the subject when there is one, the body cut at two lines (`summarizeDraftBody`), then two buttons, « Ouvrir » and « Supprimer ». | Screenshot |
| P3.3 | « Ouvrir » is an in-app link to `/drafts/<slug>`, the existing draft screen with copy and send. | `href` |
| P3.4 | « Supprimer » does not delete. It replaces the two buttons with the line « Supprimer ici ? Le brouillon Gmail ou Slack reste. » and two buttons, « Supprimer » in the danger colour and « Annuler ». « Annuler » brings the two first buttons back. | Two real taps |
| P3.5 | The confirming « Supprimer » calls `DELETE /api/drafts/<slug>`. The card leaves the list at once, the count drops by one, and a toast says « Brouillon supprimé », without « Annuler ». On a failure, the card comes back and the toast says the error. | A real tap, `GET /api/drafts` without the slug, one route blocked |
| P3.6 | Deleting touches the memory only. No call leaves for Gmail or Slack. | `grep -rn "gmail\|slack" apps/talos/api/src/drafts` prints only the channel names already there |
| P3.7 | With no ready draft, the list says « Aucun brouillon prêt ». | Seed without ready drafts |
| P3.8 | The `/drafts` screen and the draft screen are unchanged. Neither gains « Supprimer ». | `git diff origin/main -- DraftBoard.tsx DraftView.tsx` prints nothing |

### P4. The operation `draft.delete`

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| P4.1 | `POST /api/agent/changes` accepts `{ op: 'draft.delete', slug }`. It sets `memory_draft.removed` to true and inserts one `memory_event` with operation `draft.delete`, object type `draft`. It deletes no row. | `memory-changes.schema.test.ts`, an agent controller test reading the event |
| P4.2 | An unknown slug answers 404. A slug already removed answers 200 with status `unchanged` and writes no event. | Agent controller test |
| P4.3 | `DELETE /api/drafts/:slug` applies that operation with actor `pwa` and answers `{ ok: true }`. It answers 404 `Brouillon introuvable.` (the existing `draft-not-found`) when the draft is unknown or already removed. | `drafts.controller.test.ts` |
| P4.4 | A removed draft reads as absent everywhere: `GET /api/drafts`, `readyDraftCount` of `GET /api/today`, `/drafts/<slug>`, the agent's `GET /api/agent/page` (404), and the content listing of `etat/brouillons` (`memory-files.service.ts`, `RENDERERS.draft` and `SLUG_LISTERS.draft`). | One controller test per route on a seeded removed draft |
| P4.5 | `draft.status` on a removed draft answers 404. `draft.upsert` on a removed slug writes the fields it carries and leaves `removed` true, so the draft the owner deleted does not come back on its own. | Agent controller tests |
| P4.6 | `GET /api/agent/export` keeps the removed row with `removed: true`, since the export is every row. | Export test reads the flag |
| P4.7 | The operation catalogue the assistant's `write_changes` prints gains `draft.delete(slug)`, and the tool list stays under its budget. | `tool-budget.test.ts` |

## F. The Sunday focus

Seen at 375 by 812, at `/focus`, inside the app shell with no tab selected.

### F1. The API

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| F1.1 | `GET /api/focus/candidates` reads the state `focus_candidats` through `readContentFile`, as `readTopics` does. `STATE_FILES` maps `etat/focus-candidats.json` to the key `focus_candidats`. | `memory-files.core.ts` diff, controller test with a seeded state |
| F1.2 | It answers `{ generatedAt: null, candidates: [] }` when the state is missing, is not JSON or holds no list `candidats`. | Core tests |
| F1.3 | A candidate whose `title` fails the focus title rule (`focusItemSchema` of `domain/focus.core.ts`: one line, no `|`, no `**`, 300 characters at most once trimmed) is dropped. A `why` that fails the same text rule reads as `null`. A `horizon` that is not `AAAA-MM-JJ` reads as `null`. A `sujet` that is not a non-empty string reads as `topic: null`. Candidates keep the order of the state. | Core tests, one per rule |
| F1.4 | `FocusItem` gains an optional `topic`, held to the same one-line text rule. `PUT /api/focus` stores it, `GET /api/focus` answers it, and an item stored without it answers no `topic`. | `focus.controller.test.ts` round trip |
| F1.5 | The agent's `focus.replace` accepts `items[].topic`. A rank the new focus leaves empty gets a null `topic`, as it gets an empty `title` today. | `memory-plans.core.test.ts` `planFocusSlots` |
| F1.6 | The assistant's `## Focus` context section is unchanged. | `memory-context.core.test.ts` untouched |
| F1.7 | Read only. The app never writes `focus_candidats`. | Controller test answers 404 to POST, PUT, DELETE on `/api/focus/candidates` |

### F2. The screen

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| F2.1 | The title is « Garde trois sujets » (keep three subjects). Under it, a muted line « N/3 choisis · semaine du <short day> », where N is the number kept and the day is the Monday on or after the day of `generatedAt` (« semaine du 7 déc. »). Without `generatedAt`, the line shows « N/3 choisis » alone. | Screenshot, core test with `genere` a Sunday and a Monday |
| F2.2 | Then the candidates, in order, each a card with its title and its `why` in muted text. Nothing is kept when the screen opens. | Screenshot |
| F2.3 | A tap on a card keeps it and shows its rank, 1, 2 or 3, in tap order, in a round badge, with the selected surface. A tap on a kept card releases it, and the ranks after it move up by one. A tap on a fourth card while three are kept does nothing. | Core test of the selection, three real taps then a release |
| F2.4 | A kept card shows « horizon » and a date field holding the candidate's `horizon`, or empty when it has none. A tap on the field edits the date and neither keeps nor releases the card. | A real tap on the field |
| F2.5 | A button « Valider le focus » closes the screen. It is enabled only when the number kept equals the smaller of 3 and the number of candidates. | Screenshot disabled at 2 of 6, enabled at 3 |
| F2.6 | « Valider le focus » sends `PUT /api/focus` with the kept candidates in rank order, each `{ title, why?, horizon?, topic? }`: `why` and `topic` from the candidate, `horizon` from the field, an empty field sending no `horizon`. On success, a toast says « Focus enregistré » and the app opens « Jour ». On a failure, the screen stays as it was and the toast says the error. | `GET /api/focus` after a real validation shows the three items with their topics |
| F2.7 | Without candidates, the screen says « Talos n'a pas encore proposé de focus cette semaine » and shows no button. A failed read shows the `QueryState` retry. | State removed, route blocked |
| F2.8 | At 375 by 812 with six candidates and three kept, the document does not scroll. The candidates' list scrolls when it is longer, and the button stays in view. | `scrollHeight` of the document |
| F2.9 | `/focus` is opened by the Sunday notification (B4). The screen adds no tab and no tile. | `AppShell.tsx` `TABS` unchanged, `grep -rn "'/focus'" site/src` lists the route and its constant only |

### F3. « Jour » matches the focus by topic

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| F3.1 | A focus item with a `topic` matches the topic of the `sujets` state whose `page` equals it. It never falls back to its title then. A focus item without `topic`, written before this lot, keeps the folded-title match of lot 1 (H4.3). | `focus-topic.core.test.ts` cases: topic match, topic naming no topic (neutral), no topic with a title match |

## G. The graph

Seen at 375 by 812 at `/brain/graph`, reached from the « Graphe » tile of « Mémoire », as today.

### G0. Defect fixed on the way

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G0.1 | The kind `objectif` draws in the objective colour and reads « Objectif », singular like the other kinds. The old key `objectifs` is dropped. | `knowledge-graph.core.test.ts` asserts `objectif`; N7 |

### G1. The API

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G1.1 | Each node of an entity or a commitment carries `createdOn`, the day of its row's `created_at` in Europe/Paris (`formatParisDate`). A node made up for a relation's unknown end carries none. | `graph.core.test.ts`, a `created_at` at 23:30 UTC reads as the next Paris day |
| G1.2 | Each edge carries `createdOn`, the Paris day of its relation's `created_at`. | Same test |
| G1.3 | Nothing else in `GET /api/graph` changes, and no node or edge is filtered out for the views. | `graph.controller.test.ts` existing cases pass |

### G2. The screen

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G2.1 | Under the title « Graphe » and its link back to « Mémoire », a four-way toggle « Autour de », « Négligés », « Sujets », « Semaine ». | Screenshot |
| G2.2 | The view and the centred page live in the address, `?view=around|neglected|topics|week&focus=<slug>`, so the browser's back button returns to the previous view. Without `view`, « Autour de » shows. | Two taps then Back |
| G2.3 | At 375 by 812 the document never scrolls. Only the lists of « Liste », « Sujets » and « Semaine » scroll inside the view. | `scrollHeight` in each view |
| G2.4 | The date slider and the legend that hides kinds leave the screen. The graph is read at today's date (`GET /api/graph?date=<today>`). | Open question Q1; screenshot |
| G2.5 | Every colour comes from `tokens.css`: the node kinds from the existing `--color-node-*` tokens, the closed links and faded nodes from `ink-faint`, the zone beyond 90 days from `danger`. | `grep` for hex values in the new files |

### G3. « Autour de »

The rules copy the validated prototype. « X » is the centred page.

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G3.1 | X is the `focus` of the address. Without it, X is the page of kind `moi`, else the page with the most links. With an empty graph, the view says « Le graphe est vide ». With a `focus` the graph does not hold, it says « Cette page n'est pas dans le graphe ». | Core test of the choice |
| G3.2 | A search field « Une personne, un projet… » proposes the page titles, kind `carte` excepted, most linked first. Validating picks the page whose title equals the text once both are folded (`foldForSearch`), else the most linked page whose folded title contains it, and centres it. With no match, a muted line says « Aucune page ne correspond ». The field shows X's title once centred. | Core test of the match, a typed search |
| G3.3 | X's neighbours are the other ends of every relation that touches X, both directions, each counted once. A neighbour linked by several relations takes their distinct roles joined by « , », the first date line one of them has, and counts as closed only when all its relations are closed. A relation from X to itself is ignored. | Core test with two relations to one neighbour |
| G3.4 | A neighbour's role reads from the verb and the direction. When X is the relation's source, the neighbour reads with the table *As target* below. When X is its target, with *As source*. An unknown verb reads as the verb with its underscores turned to spaces. | Core test per direction and an unknown verb |
| G3.5 | Its date line is « depuis <since> » for an open relation with `since`, nothing for one without, « <since> → <until> » for a closed one with both, and « jusqu'en <until> » for a closed one without `since`. A date `AAAA` reads as the year, `AAAA-MM` as « déc. 2026 », `AAAA-MM-JJ` as « 7 déc. 2026 », and a leading `~` adds « vers ». A relation is closed when the upper bound of `until` is before today (`computeUpperBound`), which `isClosed` of `GET /api/graph?date=<today>` already says. | Core tests of the format |
| G3.6 | With 12 neighbours or fewer, they sit on an ellipse around X, from the top, clockwise, ordered by role, then closeness (highest first, none last), then number of links. The ellipse's radius is `max(70, 7 × count)`, scaled by 0.62 across and 1.15 down. Each is labelled with its title and, under it, its role and date line. | Core test of the positions |
| G3.7 | With more than 12, the closest are kept, by closeness then number of links, up to two columns of `max(4, ⌊(canvas height − 90) / 30⌋)` rows. They are ordered by role and split into a left and a right column, 30 px apart, metro style, each labelled. A muted line « N liens · M terminés · K affichés » sits at the top left of the canvas. With 12 or fewer, it reads « N liens · M terminés ». | Core test with 30 neighbours |
| G3.8 | Every other page of the graph still draws behind, smaller and faded to 16 % opacity, with its links faint. Nothing is filtered out of the data. | Screenshot, the node count drawn equals `GET /api/graph` |
| G3.9 | X's links draw dark, a closed one dashed and greyed. A closed neighbour's label is greyed. | Screenshot |
| G3.10 | A legend at the top lists the kinds present among X and its shown neighbours, each with its dot, then « lien terminé » with a dashed sample. | Screenshot |
| G3.11 | At the bottom, a chip holds X's full title and « <kind> · au centre ». A tap on it opens X's page (`/brain/page/<slug>`), the door a tap on the centred node gave before. A long press opens the action sheet of the page, as today. | A real tap, a long press |
| G3.12 | A tap on another node shows a second chip under it: its title, then its role and date line when it is a neighbour, else its kind, then « Centrer › ». A tap on that chip centres the node. A tap on the canvas's background hides the chip. | Real taps |
| G3.13 | A toggle « Carte » and « Liste » sits beside the search, on « Carte » at every visit. « Liste » replaces the canvas with every neighbour of X, grouped by role, the largest group first, each group headed by its role and its count. A row shows the kind's dot, the title, then the kind and the date line. A closed one is greyed. A tap on a row returns to « Carte » centred on it. | Screenshot, a tap |
| G3.14 | Labels drop a trailing « (…) » from a title and cut it with an ellipsis past 26 characters, or 19 when more than 13 neighbours show. | Core test |

Role wording, from the prototype's `AS_SOURCE` and `AS_TARGET`. Every string goes through `fr.json`.

| Verb | As source (the neighbour is the relation's source) | As target (the neighbour is its target) | In « Semaine » |
|---|---|---|---|
| `travaille_chez` | y travaille | employeur | travaille chez |
| `travaille_sur` | y travaille | projet | travaille sur |
| `participe_a` | participe | y participe | participe à |
| `comprend` | le contient | en fait partie | comprend |
| `responsable_de` | responsable | sous sa responsabilité | responsable de |
| `membre_de` | membre | groupe | membre de |
| `client` | projet pour ce client | client | pour le client |
| `ami_de` | ami·e | ami·e | ami·e de |
| `en_couple_avec` | en couple | en couple | en couple avec |
| `frere_soeur_de` | frère ou sœur | frère ou sœur | frère ou sœur de |
| `cousin_de` | cousin·e | cousin·e | cousin·e de |
| `parent_de` | parent | enfant | parent de |
| `colocataire_de` | coloc | coloc | coloc de |
| `a_presente` | l'a présenté·e | présenté·e | a présenté |
| `rend_compte_a` | dans l'équipe | manager | rend compte à |
| `recrute_pour` | recrute pour | recrute pour | recrute pour |
| `en_discussion_avec` | en discussion | en discussion | en discussion avec |
| `filiale_de` | filiale | maison mère | filiale de |
| `parrain_de` | parrain ou marraine | filleul·e | parrain de |
| `cofondateur_potentiel` | cofondateur potentiel | cofondateur potentiel | cofondateur potentiel avec |

### G4. « Négligés »

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G4.1 | A muted line « Proximité × jours depuis le dernier contact. Touche une personne pour voir son entourage. » heads the view. | Screenshot |
| G4.2 | A scatter of the people of `toReconnect` (`GET /api/relations`): closeness on the vertical axis, with a gridline and its number at 3, 4 and 5, and `silentDays` on the horizontal axis on a square-root scale. The axis runs from 0 to the larger of 120 and `silentDays` rounded up to 30, with ticks « 0 j », « 15 j », « 30 j », « 60 j », « 120 j », « 240 j » up to its end. A person without closeness is not drawn. | Core test of the two scales |
| G4.3 | The zone beyond 90 days is shaded in the danger colour and labelled « plus de 3 mois ». A person beyond it draws larger in the danger colour. | Screenshot |
| G4.4 | Each dot is labelled « <first word> <initial>. » of its title, a label that would overlap a placed one being left out. Dots of one closeness and nearly the same silence are spread up and down by 11 px so none hides another. | Core test of the spread and the overlap rule |
| G4.5 | Under the scatter, « À rappeler en premier : » then the people beyond 90 days, closest first, then the longest silence, each « <title> <N> j ». With nobody beyond 90 days, the line says « Personne au-delà de trois mois ». | Core test, two seeded variants |
| G4.6 | A tap on a dot or a name opens « Autour de » centred on that person's `page`. | A real tap, the address after it |
| G4.7 | Without the `relations` state, the view says « Talos n'a pas encore calculé tes relations ». With the state and nobody in `toReconnect`, it says « Personne à rappeler pour l'instant ». | Two seeded variants |
| G4.8 | Each dot is a button whose accessible name says the title, the closeness and the days, so the place on the axes is not the only carrier. | Accessibility tree |

### G5. « Sujets »

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G5.1 | A list of the topics of `GET /api/topics`, in their order. A row shows the weather dot (`WeatherDot`), the title, then one muted line: the weather in words of lot 1 (« avance sans toi », « à pousser », « bloqué ») and the people linked to the topic's page, by the graph, kinds `personne` only: the first three titles then « +N », or « aucune personne liée ». | Screenshot |
| G5.2 | A tap on a row opens « Autour de » centred on the topic's `page`. | A real tap |
| G5.3 | Without the `sujets` state, the view says « Talos n'a pas encore rangé tes sujets », the key lot 1 uses. | State removed |

### G6. « Semaine »

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| G6.1 | A group « Nouvelles pages · N » lists the nodes whose `createdOn` is within the last 7 days, today included (Europe/Paris), newest first. A row shows the short day (« lun. 7 »), the kind's dot, the title and the kind. | Core test with today and today minus 7 |
| G6.2 | A group « Nouveaux liens · N » lists the edges whose `createdOn` is in the same window, newest first. A row shows the short day and « <source title> <verb phrase> <target title> », the phrase from the table above, an unknown verb with its underscores turned to spaces. | Core test |
| G6.3 | A tap on a page row opens « Autour de » on it. A tap on a link row opens it on the link's source. | Real taps |
| G6.4 | With nothing in the window, the view says « Rien de nouveau cette semaine ». An empty group is hidden. | Seed variant |

## X. Across the four parts

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| X1 | Every empty, missing or failed case renders a sentence or the `QueryState` retry in its block, never a crash, a blank or a spinner that stays. | Each state removed and each route blocked in turn, `agent-browser errors` empty |
| X2 | Every visible string comes from `site/src/i18n/fr.json`. Talos stays French only, so no `en.json` is added. A count follows the plural with `_one` and `_other`. | `grep` for literal French in the new components |
| X3 | Both themes keep the tokens of `DESIGN.md`. No colour is written outside `tokens.css`. | `grep` for hex values |
| X4 | Tests, fixtures, seeds and this spec use synthetic data only. No name from the real memory appears. | Review of the diff |
| X5 | Every tap target outside the canvases is 44 px or more. A graph node keeps its 12 px pointer radius (`TOUCH_TARGET_RADIUS`, `KnowledgeGraph.tsx`), and a scatter dot gets the same 12 px radius. | Computed sizes |

## V. Vocabulary and documents

- V1. `VOCABULARY.md`:
  - **Brief** now reads: the one line the morning run sends as a notification, the `une_ligne` of the day plan; the history lists the past `## Brief envoyé` sections of the journal.
  - **Focus** gains `topic` on `FocusItem`.
  - A new entry **Focus candidate**: one of the six priorities the Sunday review proposes, read from the memory state `focus_candidats`, lives in `api/src/focus/`. Code `FocusCandidates` (`generatedAt` for `genere`, `candidates` for `candidats`), `FocusCandidate` (`title`, `why`, `horizon`, `topic` for `sujet`). Not to be confused with a focus item, which the owner kept.
  - **Draft** gains « a draft the owner deleted is flagged `removed` and reads as absent ».
  - **Graph**: `GraphNode` and `GraphEdge` gain `createdOn`. The views are named **around** (« Autour de »), **neglected** (« Négligés »), **topics** (« Sujets ») and **week** (« Semaine »). A **neighbour** is the other end of a relation touching the centred page, and its **role** is the verb read from the centred page's side.
- V2. `INVARIANTS.md`: `api/src/drafts/` gains the delete rules (P4.2 to P4.5), `api/src/focus/` the candidate rules (F1.2, F1.3), the topic field (F1.4) and loses « The PWA only reads the focus until the Focus lot », `api/src/graph/` gains G1.1 and G1.2 and loses `RelationTie` once its file is deleted, `api/src/memory/` gains the `draft.delete` flag rule.
- V3. `CONTRAT.md`: the `/notify` row names B1 and B4; line 194 says `une_ligne` is the morning notification's text; the routes of *Routes* above; the screens « Talos propose », « Focus » and « Graphe » replace the descriptions of « Décider » and of the graph, the date slider included.
- V4. `MEMORY-CONTRACT.md`: `memory_draft.removed`, `memory_focus_item.topic`, the state key `focus_candidats` read by the PWA, the operation `draft.delete` in §6 and its 404 in §9, `focus.replace` `items[].topic`.
- V5. `DESIGN.md` *Not done yet* loses the graph line and gains the « Autour de » layout in one paragraph.
- V6. The talos repository's `formats-pwa.md` follows B1, B4, V4 and the `topic` the focus now keeps. The owner relays it.

## Test strategy

- Unit tests at 100 % on every pure file this pull request adds, API and site. API: the candidate parser, `planFocusSlots` with `topic`, the draft delete plan, `projectStoredGraph` with `createdOn`. Site: the proposal card intent (accept, open, label line), the ready-draft order, the focus selection and the week label, the topic-first focus match, and the graph's pure rules (X's choice, the search match, neighbours and roles, date lines, ring and column positions, label cut, list groups, scatter scales and spread, the call line, the week window).
- Controller tests: `DELETE /api/drafts/:slug` (deleted, unknown, already deleted), each read of P4.4 on a removed draft, `GET /api/focus/candidates` (seeded, missing, unreadable), `PUT /api/focus` round trip with `topic`, `GET /api/graph` with `createdOn`, agent `draft.delete` and `focus.replace` with `topic`.
- `test/dev-live-seed.json` gains: one proposal of each case (no options, three options, an `appris` slug), three ready drafts and one sent, a `focus_candidats` state of six candidates dated `{{day-1}}`, four with `sujet`, one page of kind `moi` with 14 neighbours, two of them closed, so « Autour de » shows its two columns, one page with 5 neighbours for the ring, one entity of kind `objectif`, people in `relations.a_recontacter` on both sides of 90 days, and one entity and one relation created by the seed itself so « Semaine » is not empty. Names stay in the seed's synthetic set (Alice Martin, Acme, Atlas).
- `/visual-validation` asserts every P, F, G and X row on `scripts/dev-server.sh start talos` at 375 by 812, with real taps and drags from `scripts/phone.sh` for P2.4, P2.6, P2.7, P3.4, P3.5, F2.3, F2.4, G3.11, G3.12 and G4.6. It drives input behaviour only. A green run does not show that the owner decides faster.
- `/technical-validation` covers the B, P4, F1, G1 and V rows and the evidence columns that name code.

## Open questions

Each is a change the owner sees beyond the four parts. The spec follows the recommendation.

- Q1. The graph loses its date slider and its legend that hides kinds. For example, today he can slide back to « janv. 2024 » to see who was linked then, and tap « Organisation » in the legend to hide every company. The validated prototype has neither.
  - (a) Both leave. He sees four views and a legend that only explains the colours.
  - (b) The slider stays above « Autour de ». He sees one more row, and the view loses about 50 px of canvas at 375 by 812.
  - Recommendation (a), since the prototype was validated without them and « Autour de » answers « who is around X now ».
- Q2. `/focus` has no door but the Sunday notification. For example, if he swipes the notification away on Sunday, he cannot pick his focus in the app that week, only by asking Talos.
  - (a) No door. He reaches the screen only from the notification, as decided.
  - (b) A tap on the label « Focus de la semaine » on « Jour » opens `/focus`. He sees the same block, and one tap more leads to the choice.
  - Recommendation (a) for this pull request, since it is what was decided. (b) is one link if he wants it.
- Q3. A proposal's full card leaves the list. For example, « Bloquer 2 h vendredi matin » shows its category, title and two lines of reason. Its draft and « Commenter » move to its own card, reached by a long press then « Ouvrir », or by a tap when it has options.
  - (a) As described, with « Ouvrir » added to the long-press sheet. He decides in one tap, and reads the detail in two.
  - (b) Without « Ouvrir ». The full card of a proposal without options is then reachable only from its notification.
  - Recommendation (a), since (b) leaves no door to the draft text of most proposals.

## Out of scope

- The agent's morning run and Sunday review, which send the notifications (B1, B4) and write `focus_candidats`. The owner relays `formats-pwa.md` (V6). A note for `/open-pr`: list it under *Before merge*.
- Whether the journal keeps its `## Brief envoyé` section. That is the agent's call. « Historique » reads what is there.
- Deleting a draft from `/drafts` or the draft screen. Restoring a deleted draft.
- A door to `/focus` other than the notification (Q2).
- The transit-diagram drawing of the whole graph (`DESIGN.md` *Not done yet*). Paths between two pages. The assistant's `## Focus` context line.
- An English interface.
