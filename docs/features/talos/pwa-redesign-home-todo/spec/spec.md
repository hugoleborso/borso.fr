# A day screen and a todo screen fed by what Talos plans

This spec is ready for `/technical-conception`. The owner answered its six open questions on 2026-12-07. Each answer is written as a requirement where it applies, and *Owner's decisions* at the end says where.

The owner decided on 2026-12-07 to redesign the PWA in lots. This is lot 1. It replaces the « Jour » screen and the Todo screen with the validated mockups of direction A, « Figures rouges » (`homeA()`, `todoA()` and `memoire()` of the session's mockup file `talos-maquettes/index.html`, direction A only). The agent now writes three memory states for them, `aujourdhui`, `semaine` and `sujets`, and two todo attributes, `sujet` and the ready step `pret_lien` and `pret_recap`. The smallest change that meets the goal is three read routes, two new fields on a todo, one optional field on the agent's `todo.update`, the two screens rebuilt on them, and the doors the old « Jour » held moved to the « Mémoire » tab and to Réglages. Nothing else in the PWA changes.

The screen rule the owner set is « rien ne défile, sauf une liste d'éléments du même type ». Everything else goes behind a toggle or a tap that opens the detail.

## What is wrong today (read in the code this session)

- N1. « Jour » stacks the scan line, ten tiles, the notifications offer, the birthdays, the brief, the agenda, « En attente », the focus and the activity (`site/src/components/organisms/TodayOverview.tsx`). It scrolls, and nothing on it says which meeting matters or how heavy the week is.
- N2. The Todo screen carries two filters, Perso/Taff/Les deux and À faire/Faites/Toutes (`site/src/components/organisms/TodoBoard.tsx`). It has no grouping by moment or by subject.
- N3. Nothing reads `aujourdhui`, `semaine` or `sujets`. `STATE_FILES` in `api/src/memory/memory-files.core.ts` maps four state files, none of them these. The `Todo` type (`domain/todo.core.ts`) drops every `extra` attribute.

## Data shape

### Memory states, written by the agent, read only

The field names are the agent's. The values below are synthetic.

State `aujourdhui`, written by the morning brief:

```json
{
  "genere": "2026-12-07T07:17:00+01:00",
  "date": "2026-12-07",
  "lieu": "Lyon",
  "une_ligne": "Revue Atlas à 14:00",
  "reunions": [
    {"debut": "2026-12-07T14:00:00+01:00", "titre": "Revue trimestrielle Atlas", "prepa": "second-brain/reunions/2026-12-07-revue-atlas", "compte": true},
    {"debut": "2026-12-07T09:30:00+01:00", "titre": "Point équipe", "compte": false}
  ],
  "taches": ["a1b2c3d4e5", "f6a7b8c9d0", "0e1f2a3b4c"]
}
```

State `semaine`, written every night:

```json
{
  "genere": "2026-12-07T03:00:00+01:00",
  "du": "2026-12-07", "au": "2026-12-13",
  "note": 4,
  "verdict": "chargee",
  "conseil": "Semaine chargée, garde tes soirées pour te reposer.",
  "jours": [{"date": "2026-12-07", "heures_reunion": 5.5, "heures_a_confirmer": 1, "soiree": "Dîner chez Léa", "charge": "orange", "sport": null}],
  "echeances": 3,
  "sources_ko": []
}
```

`note` goes from 1 (calm) to 5 (intense). `verdict` is `legere` (note 1 or 2), `normale` (3) or `chargee` (4 or 5). `charge` is `vert`, `orange` or `rouge`. `sport` is a proposed slot as text, or `null`.

State `sujets`, written every night:

```json
{
  "genere": "2026-12-07T03:00:00+01:00",
  "sujets": [{"page": "second-brain/projets/revue-atlas", "titre": "Revue Atlas", "meteo": "orange", "raison": "Revue jeudi 14:00, chiffres à consolider", "engagements": ["engagements/2026-12-09-budget-malo"]}]
}
```

`meteo` is `vert` (moves without the owner), `orange` (needs his push) or `rouge` (blocked).

The state `semaine` is already read by the assistant's `get_startup_context` section `week`, which prints its `markdown` field and falls back to the whole JSON when there is none (`api/src/memory/memory-context.core.ts:172`). This lot leaves that reader as it is, and the PWA ignores `markdown`.

Todo attributes, in `memory_todo.extra`, which stores only `[key, value]` string pairs (`api/src/memory/memory-changes.schema.ts:146`):

- `sujet` is the slug of the topic's page.
- The ready step is two pairs. `pret_lien` is an absolute `http:` or `https:` address. `pret_recap` is one line of text, without a line break or a `|`. The todo is « prêt » (ready) when `pret_lien` is present and valid. `pret_recap` alone makes nothing ready.

The agent writes these pairs with `todo.add`, and on a todo that already exists with the new optional `extra` of `todo.update` (A10), so tagging a todo keeps its id. The talos repository's `docs/formats-pwa.md` must describe the same two pairs and the `todo.update` field. This repository cannot write there, so the owner relays it.

The state `focus_candidats` belongs to the Sunday focus screen of lot 2. This lot does not read it.

### In code

English names, proposed for `VOCABULARY.md` below. The word « sujet » becomes **topic** in code, because **subject** already names the discussion subject of the action sheet (`site/src/lib/discussion-subject.core.ts`).

```ts
type Weather = 'green' | 'orange' | 'red';          // meteo and charge: vert | orange | rouge

interface PlannedMeeting {
  startsAt: string;          // debut, ISO with offset, kept as written
  title: string;             // titre
  prepPage: string | null;   // prepa, a memory slug
  matters: boolean;          // compte
}
interface DayPlan {
  generatedAt: string;       // genere
  date: string;              // date
  place: string | null;      // lieu
  meetings: PlannedMeeting[];// reunions, in the order of the state
  todoIds: string[];         // taches, in the order of the state
}

type WeekVerdict = 'light' | 'normal' | 'busy';     // legere | normale | chargee
interface WeekDay {
  date: string;              // date
  meetingHours: number;      // heures_reunion
  evening: string | null;    // soiree
  load: Weather | null;      // charge
  sport: string | null;      // sport
}
interface WeekLoad {
  generatedAt: string;       // genere
  from: string;              // du
  to: string;                // au
  score: number | null;      // note, an integer from 1 to 5
  verdict: WeekVerdict | null;
  advice: string | null;     // conseil
  deadlineCount: number | null; // echeances
  days: WeekDay[];           // jours, by date
}

interface Topic {
  page: string;              // page
  title: string;             // titre
  weather: Weather | null;   // meteo
  reason: string | null;     // raison
  commitmentPaths: string[]; // engagements
}
interface Topics { generatedAt: string | null; topics: Topic[] }

interface ReadyStep { link: string; recap: string | null }  // pret_lien, pret_recap

// Todo (domain/todo.core.ts) gains two optional fields:
//   topic?: string      extra sujet
//   ready?: ReadyStep   extra pret_lien and pret_recap

// The agent's todo.update (memory-changes.schema.ts) gains one optional field:
//   extra?: [string, string][]   pairs merged into the todo's existing pairs (A10)
```

`heures_a_confirmer` and `sources_ko` are not read, since no screen of this lot shows them.

### Routes (session required)

| Method | Path | Response |
|---|---|---|
| GET | `/api/day-plan` | `{ plan: DayPlan \| null }` |
| GET | `/api/week-load` | `{ week: WeekLoad \| null }` |
| GET | `/api/topics` | `Topics` |
| GET | `/api/todos`, `/api/work-todos` | unchanged shape, each `Todo` with `topic` and `ready` when present |
| GET | `/api/today` | trimmed to `{ pendingProposalCount, commitmentCounts, readyDraftCount, reconnectCount, lastRuns }` (A9) |
| POST | `/api/agent/changes` | `todo.update` accepts `extra` (A10) |

### Records

No new table and no migration. The three states live in `memory_state`, the attributes in `memory_todo.extra`.

## A. The API reads the states and the attributes

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| A1 | `GET /api/day-plan` reads the state `aujourdhui` through `readContentFile`, as `readRelations` and `readFreshness` do. `STATE_FILES` maps `etat/aujourdhui.json` to the key `aujourdhui`, `etat/semaine.json` to `semaine` and `etat/sujets.json` to `sujets`. | `memory-files.core.ts` diff, a `*.service.ts` of a few lines per state, controller test with a seeded state |
| A2 | The day plan answers `{ plan: null }` when the state is missing, is not JSON, has no valid `date`, or its `date` is not the current day in Europe/Paris. A stale plan reads as no plan, so yesterday's meetings and todos never show as the current day's. | Core tests for each of the four cases, with `formatParisDate(now)` as the current day |
| A3 | A meeting without a `debut` that parses as a date with an offset, or without a `titre`, is dropped. `compte` other than `true` reads as `matters: false`. An absent or empty `prepa` reads as `prepPage: null`. A non-string entry of `taches` is dropped. | Core tests |
| A4 | `GET /api/week-load` answers `{ week: null }` when the state is missing or unreadable, or when today (Europe/Paris) is before `du` or after `au`. | Core tests, including today equal to `du` and to `au` |
| A5 | A `note` that is not an integer from 1 to 5 reads as `score: null`. An unknown `verdict` reads as `null`. A day without a valid ISO `date` is dropped. A non-numeric or negative `heures_reunion` reads as 0. An unknown `charge` reads as `load: null`. Days are sorted by date. | Core tests |
| A6 | `GET /api/topics` answers `{ generatedAt: null, topics: [] }` when the state is missing or unreadable. A topic without `page` or `titre` is dropped. An unknown `meteo` reads as `weather: null`. A non-array `engagements` reads as `[]`. An entry of `engagements` loses a trailing `.md`, so it compares with `Commitment.path`. Topics keep the order of the state. | Core tests |
| A7 | A todo whose `extra` holds `sujet` with a non-empty value carries `topic`. A todo whose `extra` holds `pret_lien` with an absolute `http:` or `https:` address carries `ready`, with `link` that address and `recap` the trimmed `pret_recap`, or `null` when `pret_recap` is absent or empty. A `pret_lien` that is not such an address gives no `ready`, whatever `pret_recap` holds. When a key appears twice, the last pair wins. Other `extra` keys are still kept on rewrite and never reach the payload. | `todos.core.test.ts` cases for each, `domain/todo.core.ts` schema |
| A8 | No PWA route of this lot writes. The only change to the agent's contract (`POST /api/agent/changes`) is A10. | Diff of `memory-changes.schema.ts` |
| A9 | `GET /api/today` answers `pendingProposalCount` (the « Décider » badge and the app icon, `AppShell.tsx`, `query-client.setup.ts`), `commitmentCounts`, `readyDraftCount` and `reconnectCount` (the counts of M2), and `lastRuns` (the scan line of R1). `date`, `focus`, `brief`, `todos`, `commitments`, `activity` and `soonBirthdays` leave the payload, `readToday` and their tests, with the helpers only they used. | `grep` of `useToday` consumers, diff of `today.service.ts`, knip |
| A10 | `todo.update` accepts an optional `extra`, a list of `[key, value]` string pairs. Each pair replaces the value of the todo's pair with the same key, in place, or is appended when the key is new. A pair with an empty value removes that key. Pairs the call does not name are kept, in their order. The todo keeps its id. Without `extra`, the stored pairs are unchanged. | `memory-plans.core.test.ts`, an agent controller test that tags a seeded todo and reads it back with the same id |
| A11 | A key or a value of `todo.update.extra` with a line break or a `|` is refused with the operation's index, since `formatStoredTodoLine` writes each pair as ` \| key: value` on the todo's line. | `memory-changes.schema.test.ts` |

## H. The « Jour » screen

Seen at 375 by 812 CSS pixels, the viewport the talos validation reports use.

### H1. Header and the next meeting that matters

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H1.1 | The header shows `place` in small muted text, then the long date as the title (« Lundi 7 décembre »). Without a plan, the place line is absent and the date is today's. The settings icon stays on the right of the header, since it is the only door to Réglages (`TodayOverview.tsx:39`, and `grep '/settings'` finds no other) and Réglages now holds the scan line (R1). | Screenshot, DOM order, a tap on the icon opens `/settings` |
| H1.2 | Under it, a block labelled « Prochaine réunion qui compte » (next meeting that matters). | Screenshot |
| H1.3 | The block shows the first meeting of `meetings`, by `startsAt`, whose `matters` is true and whose start is after now. It shows the time large in the mono face, as the hours and minutes written in `debut` (« 14:00 »), then its title. | Pure core test with a fixed now, screenshot of the seeded plan |
| H1.4 | Under the title, « +N autres réunions aujourd'hui » (+N other meetings today), where N is the number of meetings of the plan minus one, whatever their `matters` and their time. The line is absent when N is 0, and the wording follows the plural. | Core test, i18n key with `count` |
| H1.5 | When the meeting has a `prepPage`, the whole card is one in-app link to `/brain/page/<prepPage>` (built by `buildPageHref`), with a `chevron` icon on its right. It carries no `external` icon and no `target`. A tap opens the page inside the app. | DOM, a real tap, the URL after it |
| H1.6 | A meeting without `prepPage` shows the same card, not a link and without the chevron. | DOM |
| H1.7 | With a plan but no counted meeting still to come, the block says « Plus de réunion qui compte aujourd'hui » (no meeting that matters left today). | Seeded state rewritten, screenshot |
| H1.8 | Without a plan, the block says « Talos n'a pas encore préparé ta journée » (Talos has not prepared your day yet). | Day plan state removed, screenshot |

### H2. The Today and Week toggle

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H2.1 | A two-way toggle « Aujourd'hui » and « Semaine » sits under the meeting block. « Aujourd'hui » is selected on every visit. | Screenshot, `aria-pressed` or the `SegmentedFilter` state |
| H2.2 | « Aujourd'hui » shows the label « Tes N todos du jour » (your N todos of the day) and the todos of `todoIds`, in that order, at most three. N is the number shown. | Seeded plan with three ids, screenshot |
| H2.3 | An id is looked up in the personal list only (`main`), since a work todo never reaches the day screen (`isTodoListShownOnToday`). An unknown or removed id is skipped. A todo already done shows struck through with a filled station. | Core test of the selection |
| H2.4 | The todos are drawn on the meander line of `DESIGN.md`, with the round `Checkbox` station and the `MeanderRail` atom. Ring and tone follow the rules of `today-agenda.core.ts` for each todo's due date (red ring when overdue, terracotta when due today). | Screenshot, `MeanderRail` in the DOM |
| H2.5 | A tap on the station completes the todo through the existing `useUpdateTodo('main')`, with its toast and its « Annuler ». The row is the same `TodoRow` as on the Todo screen, so a tap on the text opens its detail and a swipe left deletes with undo. | A real tap, then `GET /api/todos` shows `done: true` |
| H2.6 | A todo with `ready` shows the tag « prêt » (ready) after its text. | Screenshot |
| H2.7 | With a plan whose ids match no todo, the label is absent and the list says « Pas de todo choisie pour aujourd'hui » (no todo picked for today). Without a plan, it says « Talos n'a pas encore choisi tes todos du jour » (Talos has not picked your todos yet). | Two seeded variants |

### H3. The week

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H3.1 | « Semaine » shows first the score large in the mono face, « 4/5 », then the verdict in words, « Semaine légère », « Semaine normale » or « Semaine chargée » (light, normal, busy week). | Screenshot |
| H3.2 | Under the verdict, the advice, then « N échéances » (N deadlines) with the plural. A missing score, verdict, advice or count hides only that part. | Screenshot, one seeded variant with `note` absent |
| H3.3 | Then seven columns, one per day of `days`: the day letter, the day number, a bar, the hours as text (« 5,5 h », a hyphen for 0) and « sport » when `sport` is not null. | Screenshot |
| H3.4 | The bar's filled height is `meetingHours` over 8, capped at the full track, so 8 hours or more fill it. Its colour is the token of `load`: green, orange or red. A `null` load draws a muted fill. | Core test of the scale, computed style of two bars |
| H3.5 | The three load colours and the three weather colours are tokens of `tokens.css`, written once with `light-dark()`, each at a contrast of 3 to 1 or more against `surface` in both themes. | `tokens.css` diff, contrast read in both themes |
| H3.6 | Today's column is outlined. No other column is. | Computed style |
| H3.7 | Each column is a button whose accessible name says the day, the hours and the load in words, so the load is not carried by colour alone. | Accessibility tree |
| H3.8 | A tap on a column opens a bottom sheet with the long day as title (« lundi 7 décembre »), the meeting hours (« 5,5 h de réunions », « Aucune réunion » for 0), « Soirée : <evening> » or « Soirée : libre » (free), and « Sport : <sport> » or « Sport : repos » (rest). `heures_a_confirmer` shows nowhere. | A real tap, screenshot of the sheet |
| H3.9 | The sheet closes on its « Fermer » (close) button, on a tap of the scrim and on Escape. One sheet at most is open. | Three closes |
| H3.10 | Without a week, « Semaine » says « Pas encore de semaine calculée » (no week computed yet). | Week state removed |

### H4. Focus of the week

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H4.1 | A block labelled « Focus de la semaine » lists the focus items of `GET /api/focus` with a non-empty title, in rank order, three at most. | Screenshot |
| H4.2 | Each row shows a weather dot, the title on one line (cut with an ellipsis), the weather in words, and a `chevron` icon. The words are « avance sans toi » (moves without you) for green, « à pousser » (needs your push) for orange, « bloqué » (blocked) for red. | Screenshot |
| H4.3 | A focus item matches the first topic of the state whose title equals its own once both are trimmed, lowercased and stripped of accents (`foldForSearch`, `domain/search.core.ts`). It then takes that topic's weather. With no match, or without the `sujets` state, its dot is neutral and no word shows. An item worded differently from its topic stays neutral until the Focus lot adds a topic to focus items. | Core test with « Revue Atlas » against « revue atlas » and « Révue Atlas », seeded state with one unmatched item |
| H4.4 | A tap on a row opens a bottom sheet with the dot and the words, the title, the topic's `reason` (or the focus item's `why` when it matches no topic), then the open todos whose `topic` is that topic's page, from both lists, a work todo wearing « taff » (D1.4). Each is checkable on its own list. The sheet's list scrolls when it is long. | A real tap, screenshot |
| H4.5 | A matched topic with no open todo says « Aucune todo ouverte sur ce sujet » (no open todo on this subject). | Seeded topic without todos |
| H4.6 | Without focus items, the block shows one muted line, « Pas de focus cette semaine » (no focus this week). | Focus emptied |

### H5. The screen as a whole

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H5.1 | At 375 by 812, with the seed of the test strategy, the page does not scroll in either mode, header to focus block above the tab bar. | `document.scrollingElement.scrollHeight <= innerHeight` in both modes, screenshots |
| H5.2 | Nothing scrolls sideways. | `scrollWidth === clientWidth` |
| H5.3 | The tab bar is unchanged: Jour, Todo, Décider, Mémoire, Parler à Talos, with the pending count on Décider. | Screenshot, `AppShell.tsx` `TABS` unchanged |
| H5.4 | Every visible string of the screen comes from `site/src/i18n/fr.json`. Talos stays French only (`ONLY_LOCALE = 'fr'`, `site/src/i18n/i18n.setup.ts:5`), so no `en.json` is added. | `grep` for literal French in the new components |

### H6. What leaves the « Jour » screen

The owner approved removing the ten tiles of the index and the scan line (`TodayIndex`, `ScanStatus`), the brief card (`TodayBrief`) and « En attente » (`TodayAwaited`). On 2026-12-07 he also removed the notifications offer (`NotificationsPrompt`), the birthdays three days away (`TodayBirthdays`), « Activité · N » (`TodayActivity`) and editing the focus from « Jour » (`TodayFocus`, the only mount of `FocusEditor`). The brief text is no longer shown anywhere on « Jour ».

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| H6.1 | « Jour » shows none of the ten tiles, no scan line, no brief, no « En attente », no notifications offer, no birthdays and no activity. | Screenshot, the components deleted when nothing else imports them (knip) |
| H6.2 | Every destination a removed element led to stays reachable as the table below says. | One real tap path per row |
| H6.3 | The focus is read only in the PWA until the Focus lot. `FocusEditor`, its core and `useUpdateFocus` are deleted with their only mount. `PUT /api/focus` stays, unused by the site, for the Focus lot. The owner can still change his focus by asking Talos, through « Parler à Talos » or the assistant's `write_changes` with `focus.replace`. | knip, `grep FocusEditor site/src` prints nothing |

Where each removed door leads after this lot, read in `App.tsx`, `AppShell.tsx`, `SettingsOverview.tsx` and `grep` of each path in `site/src`:

| Removed | Destination | Still reachable through |
|---|---|---|
| « À décider » | `/proposals` | The « Décider » tab, with its badge |
| « En retard » | `/todos` | The Todo tab. Overdue todos head its « Aujourd'hui » group (D2.2) |
| « On me doit » and « Je dois » | `/commitments` | The « Engagements » tile of the « Mémoire » tab (M2). The awaited commitments also show under their topic or « Sans sujet » on the Todo tab (D3.3, D3.5) |
| « Brouillons » | `/drafts` | The « Brouillons » tile of the « Mémoire » tab (M2) |
| « Relations » | `/relations`, which also lists the birthdays | The « Relations » tile of the « Mémoire » tab (M2) |
| « Récurrentes » | `/recurring` | The « Récurrentes » tile of the « Mémoire » tab (M2) |
| « Lancements » | `/runs` | The « Lancements » tile of the « Mémoire » tab (M2) |
| « Historique » | `/history`, and the past briefs | The « Historique » tile of the « Mémoire » tab (M2) |
| « Mémoire » | `/brain` | The « Mémoire » tab, with « En retard · N » above its search |
| Scan line and « Scanner » | scan age, failed sources, scan session | Réglages (R1) |
| « En attente » | the awaited commitments | The « Par sujet » view of the Todo tab (D3) |
| Brief card | today's brief text | No other place today. Past briefs are under « Historique » |
| Notifications offer | turning notifications on | Réglages, section « Notifications », whose « Activer » already subscribes (`NotificationSettings.tsx`). The iPhone install hint the offer showed outside the installed app leaves with it, and Réglages keeps its notice « Non disponibles » there |
| Birthdays three days away | upcoming birthdays | The Relations screen (M2) |
| « Activité · N » | Talos's recent activity | No other place. The day's journal stays readable as a page of the memory |
| Focus editing | `FocusEditor` | No screen until the Focus lot (H6.3) |

## M. The « Mémoire » tab

Seen at 375 by 812. Today it shows the title « Second brain », « En retard · N » (`LatePages`), the search, then the « Graphe » and « Index » tiles (`BrainSearch.tsx`). All of that stays.

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| M1 | Below the « Graphe » and « Index » tiles, and above the search results, a block labelled « Ailleurs dans Talos » (elsewhere in Talos). | Screenshot, DOM order |
| M2 | The block is a grid of two columns and six tiles, in this order: « Engagements » (`/commitments`, icon `awaited`, the Lucide hourglass), « Brouillons » (`/drafts`, icon `edit`, the pencil), « Relations » (`/relations`, icon `users`), « Récurrentes » (`/recurring`, a new icon `repeat`, Lucide `Repeat`), « Lancements » (`/runs`, icon `send`), « Historique » (`/history`, icon `activity`, Lucide `History`). Each tile is one in-app link. | Screenshot, `href` of each tile, `Icon.tsx` diff adds only `repeat` |
| M3 | A tile carries under its label the count line its old « Jour » tile had. « Engagements »: « N attendus · M dus » (awaited, owed), from `commitmentCounts`. « Brouillons »: « N prêts » (ready), from `readyDraftCount`. « Relations »: « N à rappeler » (to call back), from `reconnectCount`. « Récurrentes »: « N en retard » (overdue), counted from `GET /recurring-tasks` as before. Each follows the plural. A count of zero shows, muted. « Lancements » and « Historique » have no count line. | Screenshot, i18n keys with `count` |
| M4 | A count line is absent while its data is pending or failed, so a pending read never reads as zero, as the old index did for « Récurrentes ». | Core test of the count selection |
| M5 | With « En retard · N » folded and no search typed, the tab fits 375 by 812 without the document scrolling. An unfolded late list or search results may scroll, being lists. | `document.scrollingElement.scrollHeight <= innerHeight`, screenshot |
| M6 | A long press on a tile opens the action sheet with the discussion subject the old tile had, except on « Lancements », as before (`TodayIndex.tsx`). | A long press with `scripts/phone.sh` |

## R. Réglages

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| R1 | Réglages opens on a section « Scan », above « Passkeys », holding the scan line that left « Jour »: the age of the last scan, red past 24 hours or when there was none, the count of failed sources (a tap or a long press lists them with the age of the last Mac collection), and the « Scanner » icon that opens Claude Code with the scan prompt. It is the existing `ScanStatus`, fed by `lastRuns` of `GET /api/today`. | Screenshot, a tap on the line, the `href` of « Scanner » |
| R2 | Nothing else in Réglages changes. | Diff of `SettingsOverview.tsx` adds one section |

## D. The Todo screen

### D1. Toggle and layout

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| D1.1 | Under the title « Todo », a two-way toggle « Par moment » (by moment) and « Par sujet » (by subject). « Par moment » is selected on every visit. | Screenshot |
| D1.2 | The Perso/Taff/Les deux switch and the À faire/Faites/Toutes filter are gone. The kept choice `talos.todo-list-choice` is no longer read or written. `/todos?list=…` opens the same screen, and `/work-todos` still redirects to `/todos`. | Screenshot, `grep` of the storage key, a visit to `/work-todos` |
| D1.3 | The quick add stays docked above the tab bar. It always writes to the personal list (`main`), whatever the view. A todo added without a date lands in « Sans date ». | A real add, then `GET /api/todos` |
| D1.4 | The screen shows one merged list of the personal and the work todos, in both views. A work todo wears a small « taff » tag after its text. A personal todo wears none. Every row acts on its own list (check, swipe, delete, detail), as « Les deux » does today. | Screenshot, one action on a row of each list |
| D1.7 | When one of the two lists fails to load, the rows of the other still show, and the failed one shows the existing `QueryState` retry above the groups. | One route blocked on the dev server |
| D1.5 | Only the list scrolls. At 375 by 812 with the seed, the document does not scroll, the list container does, and the title, the toggle and the quick add stay in place. | `scrollHeight` of the document and of the list container |
| D1.6 | Rows keep the gestures of `TodoRow`: a tap on the station checks, a tap on the text opens the detail, a swipe right checks, a swipe left deletes with « Annuler », a long press opens the action sheet. | `phone.sh touch` and `phone.sh drag` on one row |

### D2. By moment

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| D2.1 | Four groups in this order: « Aujourd'hui », « Cette semaine », « Plus tard », « Sans date ». Each label carries the count of its open todos. A group with nothing to show is hidden. | Screenshot, core test |
| D2.2 | « Aujourd'hui » holds the todos due today or earlier, overdue ones first, earliest first. « Cette semaine » holds those due after today up to the Sunday of the current week, in Europe/Paris. « Plus tard » holds those due after that Sunday. « Sans date » holds the rest. Inside a group, todos follow their due date, then their position. | Pure core test with a fixed today, including a Sunday |
| D2.3 | The whole list is drawn on the meander line. The line is terracotta (`meander-now`) through « Aujourd'hui » and quiet (`meander`) elsewhere. | Computed colour of the rail in two groups |
| D2.4 | An overdue todo wears the red ring and a line « en retard · <short day> » (overdue) in the danger colour, such as « en retard · mer. 2 déc. ». A todo due today wears the terracotta ring. | Screenshot |
| D2.5 | Rows of « Cette semaine » and « Plus tard » keep their due day in the form `TodoRow` gives it. | Screenshot |
| D2.6 | Under a todo whose `topic` names a topic of the state, that topic's title shows in small muted text. A `topic` the state does not hold shows nothing. | Screenshot |
| D2.7 | A done todo shows only when it was done today (`doneOn` equal to today). It stays struck through in its group with a filled station until the day ends, and does not count. A todo done on an earlier day does not show. | Core test, a check then a reload |

Why the done rule. The done filter is gone, and today's default hid a checked todo at once (`selectVisibleTodos` with `open`). The « Jour » agenda, by contrast, kept a checked todo struck through until the next fetch. Keeping today's done todos struck through matches what the owner sees on « Jour », gives the undo toast a visible target, and survives the refetches TanStack Query makes when the app regains focus, which a rule held in memory would not. Older done todos stay on each todo's detail and in the memory.

### D3. By subject

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| D3.1 | One group per topic of the `sujets` state, in its order. The group header shows the weather dot, the topic's title and its `reason` in muted text. | Screenshot |
| D3.2 | Under it, the todos whose `topic` is that topic's page, by the order of D2.2, with the same rings and lines. The topic line of D2.6 is not repeated here. | Screenshot |
| D3.3 | Then the awaited commitments the topic lists in `commitmentPaths`: each path that names an open commitment of `GET /api/commitments` with direction `awaited`. Each shows a dashed station, its headline in muted text (`selectCommitmentHeadline`), and « en attente · <short day> » (waiting) with its due day, or « en attente » alone without one. It is not checkable. A tap opens `/commitments/<path>`. | Screenshot, a tap |
| D3.4 | A path that names no open awaited commitment is skipped. | Core test |
| D3.5 | A last group « Sans sujet » (no subject) holds the todos without `topic` or whose topic the state does not hold, then the open awaited commitments no topic lists. So every commitment « En attente » showed is still somewhere. | Core test, seeded commitment named by no topic |
| D3.6 | A topic with nothing under it keeps its header and shows « Rien d'ouvert » (nothing open). | Seeded topic without todos |
| D3.7 | Without the `sujets` state, the view shows « Sans sujet » alone, holding everything, under one muted line « Talos n'a pas encore rangé tes sujets » (Talos has not sorted your subjects yet). | State removed |

### D4. A todo Talos prepared

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| D4.1 | A todo with `ready` shows the tag « prêt » after its text (and after « taff » on a work todo). Under it, one line holds the `recap` when there is one, then the link of D4.2. | Screenshot, one seeded todo with `pret_recap` and one without |
| D4.2 | The link is a small `external` icon (Lucide `ExternalLink`, `Icon.tsx`) to `ready.link`, with `target="_blank"` and `rel="noopener noreferrer"`, and the accessible name « Ouvrir la démarche » (open the prepared step). A tap on it does not check or open the todo. It sits outside the row's text button, since a link inside a button is invalid HTML. | DOM, a real tap |
| D4.3 | The same tag shows on the « Jour » rows (H2.6) and in the focus sheet (H4.4). The recap and the icon show only on the Todo screen and in the focus sheet. | Screenshot |

## X. Across both screens

| # | Assertion | Evidence a reviewer looks for |
|---|---|---|
| X1 | Every empty or stale case renders a sentence, never a crash, a blank or a spinner that stays. Missing `aujourdhui` gives H1.8 and H2.7. Missing `semaine` gives H3.10. Missing `sujets` gives H4.3 and D3.7. A failed route shows the existing `QueryState` retry in that block only. | Each state removed in turn on the dev server, `agent-browser errors` empty |
| X2 | Each block of « Jour » loads on its own query, so a slow or failed state leaves the other blocks visible. | Network panel, one route blocked |
| X3 | Both themes keep the tokens of `DESIGN.md`. No colour is written outside `tokens.css`. | `grep` for hex values in the new components |
| X4 | Tests, fixtures, seeds and this spec use synthetic data only. No name from the real memory appears. | Review of the diff |

## V. Vocabulary and documents

- V1. `VOCABULARY.md` gains these entries, in its format.
  - **Day plan.** What the morning brief plans for today, read from the memory state `aujourdhui`. Lives in `api/src/day-plan/`. Code `DayPlan` (`generatedAt` for `genere`, `date`, `place` for `lieu`, `meetings` for `reunions`, `todoIds` for `taches`), `PlannedMeeting` (`startsAt` for `debut`, `title` for `titre`, `prepPage` for `prepa`, `matters` for `compte`). Not to be confused with the brief, which is text, or `Today`, the payload of `/api/today`.
  - **Week load.** How heavy the week is, read from the memory state `semaine`. Lives in `api/src/week-load/`. Code `WeekLoad` (`generatedAt`, `from` for `du`, `to` for `au`, `score` for `note`, `verdict` with `light`, `normal`, `busy` for `legere`, `normale`, `chargee`, `advice` for `conseil`, `deadlineCount` for `echeances`, `days` for `jours`), `WeekDay` (`date`, `meetingHours` for `heures_reunion`, `evening` for `soiree`, `load` for `charge`, `sport`).
  - **Topic.** A subject the owner is working on, with its weather, read from the memory state `sujets`. Lives in `api/src/topics/`. Code `Topics`, `Topic` (`page`, `title` for `titre`, `weather` for `meteo`, `reason` for `raison`, `commitmentPaths` for `engagements`), `Weather` (`green`, `orange`, `red` for `vert`, `orange`, `rouge`, also the `load` of a week day). Not to be confused with a discussion subject or a focus item.
  - **Todo** gains `topic` for the `extra` key `sujet` and `ready` (`ReadyStep`: `link` for `pret_lien`, `recap` for `pret_recap`).
  - **Terms this application does not use** gains « subject » for a « sujet » (it is a **topic**).
- V2. Each new API folder gets an `INVARIANTS.md` with its stale rule (A2, A4) and the test that holds it. `api/src/todos/INVARIANTS.md` loses the `TodoListChoice` line and gains the done rule of D2.7, the merged list of D1.4 and the ready rule of A7. `api/src/memory/INVARIANTS.md` gains the merge rule of A10.
- V3. `CONTRAT.md` describes the three routes, the trimmed `/today`, the two todo fields, the new « Jour », the new Todo screen, the « Ailleurs dans Talos » block of « Mémoire » and the scan line of Réglages, and drops the index and the two filters.
- V4. `MEMORY-CONTRACT.md` lists the state keys `aujourdhui`, `semaine` and `sujets` as read by the PWA, the todo `extra` keys `sujet`, `pret_lien` and `pret_recap`, and the `extra` of `todo.update` with its merge rule (A10, A11).
- V5. The talos repository's `docs/formats-pwa.md` follows V4. The owner relays it, since this repository cannot write there.

## Test strategy

- Unit tests at 100 % on every pure file the lot adds, API and site. On the API side, the three state parsers, the `extra` projection with the safe link (A7) and the `extra` merge (A10). On the site side, the next meeting (H1.3, H1.4), the day todos (H2.3), the week bar scale (H3.4), the moment grouping and done rule (D2.1, D2.2, D2.7), the topic grouping (D3.2 to D3.5), the merge of the two lists (D1.4), the focus match (H4.3) and the count lines of « Mémoire » (M3, M4).
- Controller tests for the three routes, each with a seeded state, a missing one and an unreadable one. An agent controller test for `todo.update` with `extra` (A10, A11).
- `test/dev-live-seed.json` gains synthetic `aujourdhui`, `semaine` and `sujets` states dated with `{{day+N}}`, todos with fixed `id`s, three of them in `taches`, one overdue, one due today, one with `sujet`, one with `pret_lien` and `pret_recap`, one with `pret_lien` alone, one work todo with `sujet`, and one awaited commitment named by no topic. A counted meeting starts at 23:30 of the seed day, so H1.3 shows it before that time and H1.7 after it.
- `/visual-validation` asserts every H, M, R, D and X row on `scripts/dev-server.sh start talos` at 375 by 812, in both themes for H3.5 and X3, with real taps from `scripts/phone.sh` for H1.5, H2.5, H3.8, H4.4, M2, R1, D1.6 and D4.2. It drives input behaviour only. A green run does not show that the owner knows his day faster.
- `/technical-validation` covers the A and V rows and the evidence columns that name code.

## Owner's decisions (2026-12-07)

The six questions the draft asked, and where each answer now stands.

- Q1, the doors the old « Jour » held. The six screens move to the « Mémoire » tab, in the block « Ailleurs dans Talos » (M1 to M6, H6.2). Réglages, the seventh door the question listed, got no answer, so its settings icon stays on the « Jour » header (H1.1).
- Q2, the five things the mockup drops. The scan line moves to Réglages (R1). The notifications offer, the birthdays, « Activité · N » and focus editing leave « Jour » (H6.1, H6.3). The focus is read only on « Jour » until the Focus lot.
- Q3, the lists of the Todo screen. One merged list of personal and work todos, a work todo wearing « taff », the quick add writing to the personal list (D1.3, D1.4, H4.4).
- Q4, the ready step and tagging an existing todo. Two pairs `pret_lien` and `pret_recap`, and an optional `extra` on `todo.update` merged into the existing pairs (Data shape, A7, A10, A11, V4, V5).
- Q5, matching a focus item to its topic. By normalized title in this lot (H4.3).
- Q6, the languages. French only, keys in `fr.json` (H5.4).

## Out of scope

The « Talos propose » tab. Deleting a draft (`draft.delete`). The Sunday `/focus` screen, the state `focus_candidats` and editing the focus in the PWA. The graph. The brief as a notification. Writing any of the three states. Showing `heures_a_confirmer` or `sources_ko`. The agent repository, whose `docs/formats-pwa.md` the owner updates (V5). An English interface. These are later lots.
