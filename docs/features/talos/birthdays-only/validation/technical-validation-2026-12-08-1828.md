# Technical validation — Birthdays only, no more people to reconnect with

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (short-form spec, no plan by design)
- Branch: claude/talos-birthdays-only
- Base: f82bd34fe795f2527630768c664dd7b3602cd004
- Run at: 2026-12-08T18:32:52Z
- Round: 1
- Reviewed: 80e798b5b3b6e17707996ae23c761a291e4a994d
- Touched workspaces: @borso-app/talos (plus `docs/standards/blueprint-subjects.json`)

The spec is in the short form (*Goal*, *Data shape*, *Behaviours*, *Out of scope*). Categories A and D are built from its *Data shape* and its seven *Behaviours*, and the files are taken from the diff. The three *Out of scope* bullets are deferrals and get no row. HEAD did not move during the review, so the tests ran in the working tree at the reviewed SHA. No merge commit sits above the base.

1 use case routed to /visual-validation; out of scope for this report (behaviour 4, the « Anniversaires » section reading "unchanged" on screen).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `GET /api/birthdays` returns `BirthdaysDigest` `{ generatedAt: string \| null, birthdays: UpcomingBirthday[] }`, `UpcomingBirthday` unchanged | apps/talos/api/src/birthdays/birthdays.core.ts:5-16 | `export interface BirthdaysDigest { readonly generatedAt: string \| null; readonly birthdays: UpcomingBirthday[]; }`. `UpcomingBirthday` keeps `page`, `title`, `date`, `daysUntil`, `age` | PASS |
| A02 | Data shape | The state `anniversaires` has `genere` and `anniversaires[{ page, titre, date, dans_jours, age }]` | apps/talos/api/src/birthdays/birthdays.core.ts:22-33 | `genere: z.string().regex(ISO_DAY_PATTERN), anniversaires: z.array(z.unknown()).optional()`, then `[TITLE_FIELD]: z.string().min(1), date: …, dans_jours: z.number().int(), age: z.number().int().nullish()` | PASS |
| A03 | B1 | The API reads the state `anniversaires` at path `etat/anniversaires.json` | apps/talos/api/src/birthdays/birthdays.service.ts:5-9; apps/talos/api/src/memory/memory-files.core.ts:21 | `const BIRTHDAYS_PATH = 'etat/anniversaires.json';` and `['etat/anniversaires.json', 'anniversaires'],` | PASS |
| A04 | B1 | `daysUntil` moves by the days elapsed since `genere`, a passed birthday is dropped | apps/talos/api/src/birthdays/birthdays.core.ts:45,63,69 | `daysUntil: daysUntil - elapsedDays,` / `const elapsedDays = measureElapsedDays(genere, today);` / `.filter((birthday) => birthday.daysUntil >= 0),` | PASS |
| A05 | B1 | An unreadable entry is skipped | apps/talos/api/src/birthdays/birthdays.core.ts:38-39,67-68 | `if (!birthdayEntry.success) return null;` / `.filter((birthday) => birthday !== null)` | PASS |
| A06 | B1 | A missing or unreadable state reads as no birthday | apps/talos/api/src/birthdays/birthdays.core.ts:58-60 | `if (raw === null) return NO_BIRTHDAYS;` / `if (!birthdaysFile.success) return NO_BIRTHDAYS;` | PASS |
| A07 | B2 | `GET /api/relations` is replaced by `GET /api/birthdays` | apps/talos/api/src/app.ts:66; apps/talos/api/src/birthdays/birthdays.controller.ts:7-10 | `.route('/api/birthdays', buildBirthdaysRouter())`, the `/api/relations` route removed; `.get('/', async (context) => context.json(await readBirthdays(new Date())));` | PASS |
| A08 | B2 | Nothing reads `a_recontacter` any more | whole tree | `grep -rnE "a_recontacter\|toReconnect\|reconnectCount\|relations\.json\|useRelations\|api/relations" apps/talos packages docs/standards` prints no match | PASS |
| A09 | B3 | `GET /api/today` no longer returns `reconnectCount` | apps/talos/api/src/today/today.service.ts:13-34 | `Today` holds `pendingProposalCount`, `commitmentCounts`, `readyDraftCount`, `lastRuns`; `readRelations(now)` dropped from the `Promise.all` | PASS |
| A10 | B4 | The « Relations » screen shows the « Anniversaires » section only | apps/talos/site/src/components/organisms/RelationsBoard.tsx:14-35 | `const birthdays = useBirthdays();` then one `<section>` with `{t('relations.birthdays')}` and `<BirthdayList birthdays={birthdays.data.birthdays} />` | PASS |
| A11 | B4 | The site reads the birthdays from `/api/birthdays` | apps/talos/site/src/lib/queries/birthdays.queries.ts:10-17 | `const response = await api.api.birthdays.$get();` | PASS |
| A12 | B5 | The « Relations » tile keeps its place and link, with no count line | apps/talos/site/src/components/organisms/memory-shortcuts.core.ts:54-60,84 | `key: 'relations', to: '/relations', icon: 'users',` third in `MEMORY_SHORTCUTS`; `relations: [],` in `COUNT_READINGS` | PASS |
| A13 | B6 | The graph has three views « Autour de », « Sujets », « Semaine » | apps/talos/site/src/components/organisms/graph-views.core.ts:1-3; GraphScreen.tsx:19-29 | `export type GraphView = 'around' \| 'topics' \| 'week';` / `export const GRAPH_VIEWS: readonly GraphView[] = ['around', 'topics', 'week'];` | PASS |
| A14 | B6 | `?view=neglected` opens « Autour de » | apps/talos/site/src/components/organisms/graph-views.core.ts:15-24 | `return GRAPH_VIEWS.some((view) => view === value);` / `view: isGraphView(view) ? view : 'around',` | PASS |
| A15 | B7 | Discussing the « Relations » tile names the state `anniversaires` | apps/talos/site/src/lib/discussion-subject.core.ts:17-21 | `const STATE_KEYS = { scan: 'last_scan', relations: 'anniversaires', recurring: 'recurring', } as const;` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <27 added or modified .ts/.tsx files>` | exit 0, no diagnostic | PASS |
| B02 | Typecheck | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B03 | Unused exports and files | `pnpm exec knip --workspace apps/talos` | exit 0, nothing reported | PASS |
| B04 | No abbreviations or one-letter locals; function names describe the result | read in full | `parseBirthdays`, `readBirthdays`, `buildBirthdaysRouter`, `useBirthdays`, `selectBirthdayDayKey`, `selectBirthdayTone`; no single-letter local | PASS |
| B05 | Magic numbers and strings are named constants | read in full | `BIRTHDAYS_PATH`, `TOMORROW = 1`, `SOON_DAYS = 3`, `ISO_DAY_LENGTH`, `TITLE_FIELD`; none bare | PASS |
| B06 | Type assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)[A-Z{]'` on changed files | one hit, the English word in a test name at apps/talos/site/src/App.test.tsx:206 ("before any passkey exists"), not a type | PASS |
| B07 | `noUncheckedIndexedAccess` honoured | read in full | no indexed array access added; the removed `SCORED_LEVELS[...]` guard left with its file | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B09 | Standards checklist 01-naming: "an invariant promising behaviour carries a `Held by:` line" | read in full | `- \`daysUntil\` is moved to today from the day of \`genere\`, so a state written the day before still reads right, and a birthday that has passed is dropped.` at apps/talos/api/src/birthdays/INVARIANTS.md:8 has no `Held by:` line, while its own header (line 4) promises one and `day-plan/INVARIANTS.md:9` shows the form. The covering test exists: `api/src/birthdays/birthdays.core.test.ts` › moves the counts to today when the state dates from an earlier day, dropping past birthdays. Introduced: this branch (new file, carrying over the gap of the deleted `relations/INVARIANTS.md`); Fix size: one line | FAIL (non-blocking) |
| B10 | Standards checklist 01-naming: a `VOCABULARY.md` definition and an `INVARIANTS.md` rule are still true | read in full | VOCABULARY.md « Birthdays »: "read from the state `anniversaires` (`etat/anniversaires.json`) … Lives in: `api/src/birthdays/`", and `BirthdaysDigest (generatedAt for genere, birthdays for anniversaires)` match birthdays.core.ts:13-16 and 62-65. The invariant matches birthdays.core.ts:45,69 | PASS |
| B11 | Standards checklist 01-naming: `select…` / `build…` return what the verb says; file name says what it holds | read in full | `selectBirthdayDayKey` returns a key, `selectBirthdayTone` a tone, `buildBirthdaysRouter` a router; `birthday-list.core.ts` holds the pure helpers of `BirthdayList.tsx` | PASS |
| B12 | Standards checklist 01-naming: a comment says something the code cannot | read in full | the two `Stryker disable` reasons at birthdays.core.ts:57,61 name the equivalent mutant and why; no restating comment added | PASS |
| B13 | Standards checklist 03-typing: a response type comes from the Hono client; untrusted input is parsed with Zod | read in full | birthdays.queries.ts:16 `return await response.json();` (typed by the client); birthdays.core.ts:59 `birthdaysFileSchema.safeParse(parseJsonOrNull(raw))` | PASS |
| B14 | Standards checklist 02-purity: the `.core.ts` vs `.utils.ts` choice | read in full | `birthday-list.core.ts` names domain words (birthday, today, tomorrow), so `.core` is right | PASS |
| B15 | Standards checklist 09-i18n: a key's dotted path names the screen and the element | read in full | no key added; the used keys `relations.birthday.today`, `relations.birthdays`, `relations.empty` stay under the screen that renders them | PASS |
| B16 | Standards checklist 10-testing: "a test name states the behaviour and the condition" | read in full | `describe('the graph in four views', () => {` at apps/talos/site/src/App.graph.test.tsx:91 now names four views, while this branch leaves three (graph-views.core.ts:3) and line 176 asserts the fourth is gone. Introduced: this branch (the name was true before it); Fix size: one line | FAIL (non-blocking) |
| B17 | Standards checklist 05-frontend: no new label explains the interface; no boolean prop family | read in full | RelationsBoard.tsx adds no label, only removes the « À recontacter » section | PASS |
| B18 | Standards checklist 12-linting: a disable reason is a checkable claim about its line | read in full | birthdays.core.ts:57 and :61 state the equivalent mutant on that line; the mutation run below kills every other mutant | PASS |
| B19 | Blueprint markers | read in full, `scripts/reports.sh blueprints` | each new file carries `// @FollowsBlueprint` (`controller-guarded-router`, `service-read-model`, `core-parse-untrusted`, `core-view-intent`, `query-module`), recorded in `docs/standards/blueprint-subjects.json`; `pnpm exec vitest run scripts/blueprints/subjects.core.test.ts` exit 0 (29 tests) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed f82bd34fe795f2527630768c664dd7b3602cd004 --coverage --reporter=verbose` | 0. 29 files, 198 tests, including `api/src/birthdays/birthdays.core.test.ts`, `site/src/components/organisms/RelationsBoard.test.tsx`, `birthday-list.core.test.ts`, `graph-views.core.test.ts`, `memory-shortcuts.core.test.ts`, `site/src/lib/discussion-subject.core.test.ts`, `App.graph.test.tsx`, `App.memory.test.tsx`. Coverage 100% statements, branches, functions and lines | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed f82bd34fe795f2527630768c664dd7b3602cd004 --reporter=verbose` | 0. 31 files, 255 tests, including `api/src/birthdays/birthdays.controller.test.ts` (3) and `api/src/today/today.controller.test.ts` (2) | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh f82bd34fe795f2527630768c664dd7b3602cd004 apps/talos` | 0. 6 gated files, 167 mutants, 167 killed, 0 survived, score 100 | PASS |
| C04 | repository scripts | `pnpm exec vitest run scripts/blueprints/subjects.core.test.ts --reporter=verbose` (reads the changed `blueprint-subjects.json`, which `--changed` does not follow) | 0. 29 tests | PASS |
| C05 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | 10 `.utils.ts` files, none missing a test | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: the API reads the state `anniversaires` at `etat/anniversaires.json` | `it('reads the stored birthdays state, counted from today', …)` at apps/talos/api/src/birthdays/birthdays.controller.test.ts:17, seeding `"key": "anniversaires"` (test/memory-seed.json); the assertion `expect(await response.json()).toEqual({ generatedAt: '2026-10-05T03:00:00+02:00', birthdays: [{ page: 'second-brain/personnes/alice-martin', … daysUntil: 4, age: 34 }] })` at :22. Also `expect(locateMemoryFile('etat/anniversaires.json')).toEqual({ kind: 'state', key: 'anniversaires' })` at api/src/memory/memory-files.core.test.ts:23 | PASS |
| D02 | B1: `daysUntil` moves by the days elapsed since `genere` | `it('moves the counts to today when the state dates from an earlier day, dropping past birthdays', …)` at apps/talos/api/src/birthdays/birthdays.core.test.ts:53; `expect(parseBirthdays(birthdaysFile(), '2026-10-10').birthdays).toStrictEqual([{ … daysUntil: 10 … }])` at :54 (written as 12 on 2026-10-08) | PASS |
| D03 | B1: a passed birthday is dropped | same test, birthdays.core.test.ts:54: Claire (`dans_jours: 0` on 2026-10-08) is absent from the strict list read on 2026-10-10 | PASS |
| D04 | B1: an unreadable entry is skipped | `it('skips the entries it cannot read and accepts a missing list', …)` at birthdays.core.test.ts:75; `expect(digest).toStrictEqual({ generatedAt: GENERATED_AT, birthdays: [] })` at :82 with a `date: 'bientôt'` entry and a string entry | PASS |
| D05 | B1: a missing or unreadable state reads as no birthday | `it('answers nothing to show for a missing, unreadable or undated state', …)` at birthdays.core.test.ts:89; `expect(parseBirthdays(null, '2026-10-08')).toStrictEqual(empty);` :91 and `expect(parseBirthdays('{', '2026-10-08')).toStrictEqual(empty);` :92. Through the API, `expect(await response.json()).toEqual({ generatedAt: null, birthdays: [] });` at birthdays.controller.test.ts:39 | PASS |
| D06 | B2: `GET /api/birthdays` answers the digest | birthdays.controller.test.ts:17-22 as in D01; session guard `expect((await requestJson(app, '/api/birthdays')).status).toBe(401);` at :44 | PASS |
| D07 | B2: `GET /api/relations` is gone and nothing reads `a_recontacter` | **structural:** apps/talos/api/src/app.ts:66 mounts `/api/birthdays` and no `/api/relations`; `parseBirthdays`' schema (birthdays.core.ts:22-25) has no `a_recontacter` key, and the tree-wide grep in A08 finds no reader | PASS |
| D08 | B3: `GET /api/today` no longer returns `reconnectCount` | `it('counts what the badges and the memory tiles show, and reads the last scan', …)` at apps/talos/api/src/today/today.controller.test.ts:28; `expect(await response.json()).toEqual({ pendingProposalCount: 2, commitmentCounts: …, readyDraftCount: 1, lastRuns: … })` at :32, which fails on an extra defined `reconnectCount` key | PASS |
| D09 | B4: the « Relations » screen shows the « Anniversaires » section only; « À recontacter » is gone | `it('lists the coming birthdays with the age and the day, and nothing else', …)` at apps/talos/site/src/components/organisms/RelationsBoard.test.tsx:46; `expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toStrictEqual(['Relations', 'Anniversaires'])` at :55-58, and `expect(new URL(request.url).pathname).toBe('/api/birthdays')` at :48 | PASS |
| D10 | B4: the birthdays section reads "unchanged" on screen | routed to /visual-validation | routed to /visual-validation |
| D11 | B5: the « Relations » tile keeps its place and its link | `it('lists six doors below the graph and the index, …', …)` at apps/talos/site/src/App.memory.test.tsx:167; the strict tile list `['Engagements2 attendus · 0 dû', 'Brouillons1 prêt', 'Relations', 'Récurrentes2 en retard', …]` at :184-191; `a[href="/relations"]` read at :229 | PASS |
| D12 | B5: the tile has no count line | same strict list at App.memory.test.tsx:187 (`'Relations'` with no count text); `expect(selectShortcutCountLine('relations', LOADED)).toBeNull();` at apps/talos/site/src/components/organisms/memory-shortcuts.core.test.ts:41 | PASS |
| D13 | B6: the graph has three views, « Négligés » gone | `it('keeps the view in the address, so Back returns to « Autour de »', …)` at apps/talos/site/src/App.graph.test.tsx:171; `expect([...mounted.container.querySelectorAll('button')].map((button) => button.textContent)).not.toContain('Négligés');` at :174-176; « Sujets » and « Semaine » are opened at :177 and :221 | PASS |
| D14 | B6: an old `?view=neglected` link opens « Autour de » | `it('falls back to « Autour de » without a known view, and to no page without a focus', …)` at apps/talos/site/src/components/organisms/graph-views.core.test.ts:12; `expect(readGraphAddress(new URLSearchParams('view=neglected')).view).toBe('around');` at :18 | PASS |
| D15 | B7: discussing the « Relations » tile names the state `anniversaires` | `it('cites the type and slug of the memory record', …)` at apps/talos/site/src/lib/discussion-subject.core.test.ts:5; `expect(selectSubjectReference({ kind: 'relations' })).toBe('état: anniversaires');` at :10. The tile carries `subject: { kind: 'relations' }` at memory-shortcuts.core.ts:59 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -nE '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\()'` prints nothing. `grep -nE '^\+(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^\+let '` on the api diff prints nothing. The only module-level values are constants and Zod schemas (birthdays.core.ts:18-35, birthdays.service.ts:5). `readBirthdays` (birthdays.service.ts:8-10) is a read | PASS |

## Blocking findings

- none

## Non-blocking findings

- B09 — apps/talos/api/src/birthdays/INVARIANTS.md:8 promises behaviour with no `Held by:` line; the covering test is `api/src/birthdays/birthdays.core.test.ts` › moves the counts to today when the state dates from an earlier day, dropping past birthdays.
- B16 — `describe('the graph in four views', …)` at apps/talos/site/src/App.graph.test.tsx:91 names four views where three remain.

## Notes

- The « Birthdays » entry of apps/talos/VOCABULARY.md keeps "Not to be confused with: a relation of the graph, which links two pages", written when the term was « Relations ». Is that line still the confusion a reader of « Birthdays » would make, or does it belong elsewhere?
- The old `relations` row stays in `memory_state` (out of scope). MEMORY-CONTRACT.md no longer lists the key `relations`. Should the key list say the row is left in place and read by nothing, so a reader of the table does not take it for a live state?

## Verdict: PASS
