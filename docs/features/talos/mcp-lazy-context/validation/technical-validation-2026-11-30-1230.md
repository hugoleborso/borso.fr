# Technical validation — Talos MCP discovers its context on demand

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (Tier 1 change), files taken from the diff
- Branch: feat/talos-mcp-lazy-context
- Base: c08559a4257bd650c43e7a87ea2ce2bdde03c0e6
- Run at: 2026-11-30T12:35:14Z
- Round: 1
- Reviewed: faebe3dc0c7342c0d39c85aa5aeef0c244806c2e
- Touched workspaces: @borso-app/talos

The spec is in the short form (*Goal*, *Behaviours*, *Evidence*, *Out of scope*). Categories A and D are built from the *Behaviours* bullets and the two *Evidence* claims that name code. *Out of scope* holds only deferrals and is skipped. 0 use cases routed to /visual-validation; out of scope for this report. HEAD did not move during the review, and lint, tests and Stryker ran in the working tree at the reviewed SHA. No merge commit sits above the base.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | — | UNVERIFIABLE (non-blocking) |
| A01 | Behaviours 1, `documents` | The document `talos/vocal` alone | apps/talos/api/src/memory/activation.core.ts:7 | `export const ACTIVATION_DOCUMENT_SLUGS = ['talos/vocal'] as const;` | PASS |
| A02 | Behaviours 1, `missing` | `missing: ["talos/vocal"]` when absent | apps/talos/api/src/memory/activation.core.ts:100-101 | `missing: lookedUp.filter((document) => !isFound(document)).map((document) => document.slug),` | PASS |
| A03 | Behaviours 1, `closePeople` filter | Slug under `second-brain/personnes/`, not archived, closeness 5 or 4 | apps/talos/api/src/memory/activation.core.ts:46-51 | `!entity.archived && entity.slug.startsWith(CLOSE_PERSON_SLUG_PREFIX) && Number(entity.closeness) >= MINIMUM_CLOSENESS` | PASS |
| A04 | Behaviours 1, `closePeople` order | Closest first, then by name | apps/talos/api/src/memory/activation.core.ts:55, :104 | `return Number(right.closeness) - Number(left.closeness) \|\| left.title.localeCompare(right.title);` | PASS |
| A05 | Behaviours 1, line format | `<title> (p<closeness>, <slug>) : <who>`, no ` : <who>` without a summary | apps/talos/api/src/memory/activation.core.ts:69-72 | `` const name = `${entity.title} (p${String(entity.closeness)}, ${entity.slug})`; return who === '' ? name : `${name} : ${who}`; `` | PASS |
| A06 | Behaviours 1, `<who>` | First sentence, `(src: …)` removed, `[[a/b/c]]` shortened to `c`, cut at 120 | apps/talos/api/src/memory/activation.core.ts:58-66 | `.replace(SOURCE_REFERENCE_PATTERN, '').replace(LINK_PATTERN, '$1')` … `sentence.length > WHO_LIMIT ? `${sentence.slice(0, WHO_LIMIT)}${ELLIPSIS}` : sentence` | PASS |
| A07 | Behaviours 1, `loadable` | Sections, `talos/claude-md`, `talos/regles`, each `preferences/*` via `read_document`, then `list_skills`, in that order | apps/talos/api/src/memory/activation.core.ts:75-89; memory-read.service.ts:253-259 | `...CONTEXT_SECTION_NAMES.map(...)`, `...[...ON_DEMAND_DOCUMENT_SLUGS, ...preferenceSlugs].map(...)`, `{ what: 'skills', tool: 'list_skills' }`; `listDocumentsUnder(PREFERENCE_SLUG_PREFIX)` | PASS |
| A08 | Behaviours 1 | Never loads a skill body, writes nothing | apps/talos/api/src/memory/memory-read.service.ts:244-260 | `const [lookedUp, entities, preferences] = await Promise.all([ ... findMemoryDocumentContent(slug) ..., listEntities(), listDocumentsUnder(PREFERENCE_SLUG_PREFIX) ])`, reads only | PASS |
| A09 | Behaviours 2 | Required `section` among the seven names | apps/talos/api/src/agent/agent.schema.ts:34; memory-context.core.ts:66-74 | `export const contextSectionInputSchema = z.object({ section: z.enum(CONTEXT_SECTION_NAMES) });` | PASS |
| A10 | Behaviours 2 | Answers `{ markdown }` holding that section alone | apps/talos/api/src/agent/memory-tools.controller.ts:40-42; memory-read.service.ts:290-294 | `run: async ({ section }) => await readContextSection(section),` / `return { markdown: composeContextSection(await CONTEXT_SECTION_READERS[section]()) };` | PASS |
| A11 | Behaviours 2, `focus` | Focus items as in the startup context | apps/talos/api/src/memory/memory-context.core.ts:141-143, :230 | `renderFocusLines` shared: `renderSection('Focus', renderFocusLines(input.focus)),` | PASS |
| A12 | Behaviours 2, todos | Open todos of that list, each with its id | apps/talos/api/src/memory/memory-context.core.ts:199-203 | `.filter(selectOpenTodosOf(TODO_LIST_OF_SECTION[input.section])).map((todo) => `- ${todo.text}${describeDueDate(todo)} (id ${todo.id})`);` | PASS |
| A13 | Behaviours 2, `open_commitments` | As in the startup context | apps/talos/api/src/memory/memory-context.core.ts:145-152, :233 | `renderSection('Engagements ouverts', renderCommitmentLines(input.commitments)),` | PASS |
| A14 | Behaviours 2, `week` | `markdown` of state `semaine`, else its JSON, else an absent line | apps/talos/api/src/memory/memory-read.service.ts:65, :276; memory-context.core.ts:177-180 | `const WEEK_STATE_KEY = 'semaine';` / `if (week === null) return [WEEK_ABSENT_LINE]; return [hasMarkdown(week) ? week.markdown.trim() : stringifyState(week)];` | PASS |
| A15 | Behaviours 2, `sources` | States `cursors` and `last_scan`, as in the startup context | apps/talos/api/src/memory/memory-read.service.ts:277-283 | `readStateValue('cursors'), readStateValue('last_scan'),` rendered by the shared `renderSourceLines` | PASS |
| A16 | Behaviours 2, `recent_events` | Last 30 memory events | apps/talos/api/src/memory/memory-read.service.ts:60, :286 | `const RECENT_EVENT_COUNT = 30;` / `events: await listRecentEvents(RECENT_EVENT_COUNT),` | PASS |
| A17 | Behaviours 3 | `GET /api/agent/context` answers exactly what it answered before | apps/talos/api/src/memory/memory-context.core.ts:230-235; agent.service.ts:133 | heading kept: `renderSection('État', renderSourceLines(input.cursors, input.lastScan)),`; route still calls `composeMemoryContext(budgetBytes, new Date())` | PASS |
| A18 | Goal | Tool count stays eighteen | apps/talos/api/src/agent/memory-tools.controller.ts:28-43 | `activate_talos` and `get_startup_context` redefined in place, no tool added or removed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <9 changed .ts files>` | exit 0, no diagnostics | PASS |
| B02 | Unused exports | `pnpm knip` | exit 0 | PASS |
| B03 | No abbreviations / 1-letter locals | read in full | none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `tool: 'get_startup_context'` at activation.core.ts:79, `tool: 'read_document'` at :84, `tool: 'list_skills'` at :87 repeat the tool names defined in memory-tools.controller.ts:29,37 and elsewhere; renaming a tool leaves `loadable` naming one that does not exist with no compile error. `readStateValue('cursors')`, `readStateValue('last_scan')` at memory-read.service.ts:279-280 repeat the literals of :115. Introduced: this branch; Fix size: one file each | FAIL (non-blocking) |
| B05 | Magic strings: one constant per value | read in full | `export const PREFERENCE_SLUG_PREFIX = 'preferences/';` at activation.core.ts:10 duplicates `const PREFERENCES_PREFIX = 'preferences/';` at memory-read.service.ts:64, both now read in the same service (:111, :253). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep ' as [A-Z{(]'` on changed files | none found | PASS |
| B07 | `noUncheckedIndexedAccess` | read in full | no array index access added; `CONTEXT_SECTION_HEADINGS[section]` and `TODO_LIST_OF_SECTION[input.section]` index total records | PASS |
| B08 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none (API-only diff) | PASS |
| B09 | Standards checklist: "a `build…`, `project…` or `select…` returns what its verb says" (01-naming.md:322) | read in full | `function selectOpenTodosOf(list: string) { return (todo: ContextTodo) => ... }` at memory-context.core.ts:90 returns a predicate, not the subset the `select…` row of the verb table promises (01-naming.md:66). Introduced: this branch; Fix size: one file (2 call sites) | FAIL (non-blocking) |
| B10 | Standards checklist: invariants and vocabulary still true (01-naming.md:317) | `grep` of talos INVARIANTS/VOCABULARY for the changed tools | apps/talos/api/src/mcp/INVARIANTS.md:8 "serves exactly eighteen tools, `activate_talos` first" still holds (mcp.controller.test.ts:117 passes); MEMORY-CONTRACT.md:224-225 matches the code | PASS |
| B11 | Standards checklist: untrusted input parsed with Zod (03-typing.md:134) | read in full | `inputSchema: contextSectionInputSchema` at memory-tools.controller.ts:40 | PASS |
| B12 | Standards checklist: derived types derived (03-typing.md:131) | read in full | `IdentifiedTodo extends ContextTodo` and `ContextSectionInput` are core input shapes in the existing style of `ContextInput`; rows still come from `$inferSelect` in the repository | PASS |
| B13 | Standards checklist: comments, boolean names, file names, `.core` vs `.utils` | read in full | no comment added; no negated boolean; both cores hold Talos rules (`.core.ts` correct) | PASS |
| B14 | Blueprint shape | blueprint-index.md `core-projection`, `core-serializer`, `service-read-model` | `readContextSection` reads, then hands rows to the pure `composeContextSection` (memory-read.service.ts:290-294) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse c08559a…) --coverage --reporter=verbose` | 0; 3 files (agent.schema.test.ts, activation.core.test.ts, memory-context.core.test.ts), 26 tests; coverage 100% statements, branches, functions, lines | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse c08559a…) --reporter=verbose` | 0; 28 files, 214 tests, including memory-tools.controller.test.ts, tool-budget.test.ts, mcp.controller.test.ts, agent.controller.test.ts | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse c08559a…) apps/talos` | 1; score 98.80, 3 survivors (below) | FAIL (blocking) |
| C04 | @borso-app/talos | `*.utils.ts` sibling tests | no `*.utils.ts` changed | PASS |

C03 survivors, verbatim from Stryker:

- `activation.core.ts:59:16` MethodExpression: `.trim()` removed from `describeWho`. Failing case no test sets up: `describeWho(' Amie.')` returns `'Amie'` today and `' Amie'` under the mutant, so the line reads `Zoé (p4, …) :  Amie`.
- `memory-context.core.ts:170:5` ConditionalExpression: `typeof value === 'object' &&` replaced by `true &&` in `hasMarkdown`.
- `memory-context.core.ts:171:5` ConditionalExpression: `value !== null &&` replaced by `true &&` in `hasMarkdown`. `renderWeekLines` returns on `week === null` before `hasMarkdown` is reached, so this guard is unreachable from the only caller.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | `documents` holds `talos/vocal` alone | `it('loads the voice rules alone')` at activation.core.test.ts:18, `expect(ACTIVATION_DOCUMENT_SLUGS).toEqual(['talos/vocal']);`; e2e `it('activates Talos with the voice rules, …')` at memory-tools.controller.test.ts:89, `documents: [{ slug: 'talos/vocal', content: 'Réponds en deux phrases.' }]` with `talos/regles` and `preferences/redaction` written | PASS |
| D02 | `missing: ["talos/vocal"]` when absent | `it('keeps the documents found and names the missing ones')` at activation.core.test.ts:22, `expect([absent.documents, absent.missing]).toEqual([[], ['talos/vocal']]);` | PASS |
| D03 | `closePeople` keeps only unarchived `second-brain/personnes/*` at closeness 5 or 4 | `it('lists the people at closeness 5 then 4 by name, one line each, and nobody else')` at activation.core.test.ts:33, fixture with closeness 3, null, archived and an organisation slug; `expect(composeActivation([], entities, []).closePeople).toEqual([...4 lines])` | PASS |
| D04 | Closest first, then by name | same test, input order Zoé/Bob/Ana/Max, expected `'Ana (p5, …)', 'Bob (p5, …)', 'Max (p4, …)', 'Zoé (p4, …)'` | PASS |
| D05 | Line format, and no ` : <who>` without a summary | same test, `'Ana (p5, second-brain/personnes/ana) : Sœur'` and `'Bob (p5, second-brain/personnes/bob)'`; e2e at memory-tools.controller.test.ts:103 `closePeople: [`Alice Martin (p4, ${ALICE}) : Cheffe de projet chez Acme`]` | PASS |
| D06 | `<who>`: first sentence, `(src: …)` removed, links shortened | `it('keeps the first sentence, without source references, with links shortened')` at activation.core.test.ts:79, `.toBe('Mère de Hugo, vit avec gilles-borsoni')` | PASS |
| D07 | `<who>` cut at 120 characters | `it('cuts a long sentence at 120 characters with an ellipsis')` at activation.core.test.ts:95, `expect(describeWho('a'.repeat(121))).toBe(`${'a'.repeat(120)}…`);` | PASS |
| D08 | `loadable` items and their order | `it('lists every section, the house documents, each preference and the skills with the tool to call')` at activation.core.test.ts:53, exact `toEqual` of 11 items; e2e at memory-tools.controller.test.ts:104 reads `preferences/redaction` from the database into `loadable` | PASS |
| D09 | Never loads a skill body and writes nothing | memory-tools.controller.test.ts:116 `expect(JSON.stringify(activation.body)).not.toContain(body);` for the skill, `talos/regles` and preference bodies; :118 `expect(await countEvents()).toBe(eventsBefore);` | PASS |
| D10 | `section` is required among the seven names | memory-tools.controller.test.ts:134 `section: 'index'` → `.isError).toBe(true)`; **structural:** a missing `section` is refused by `z.object({ section: z.enum(CONTEXT_SECTION_NAMES) })` at agent.schema.ts:34 | PASS |
| D11 | `{ markdown }` holds that section alone | memory-tools.controller.test.ts:121 `it('loads one section of the startup context, …')`, :133 `toMatchObject({ markdown: expect.stringMatching(/^## Focus\n/) })`; memory-context.core.test.ts:194 exact `toBe` per section | PASS |
| D12 | `focus` as in the startup context | memory-context.core.test.ts:194, `composeContextSection({ section: 'focus', focus: INPUT.focus })).toBe('## Focus\n\n- **Atelier Acme** — date proche \| horizon: 2026-10-20\n- **Voyage**\n')` | PASS |
| D13 | `personal_todos` / `work_todos`: open todos of that list with ids | `it('writes the open todos of one list with their ids')` at memory-context.core.test.ts:211, fixture with done, removed and other-list todos, `.toBe('## Todo\n\n- Envoyer le devis (échéance 2026-10-18) (id t0)\n')` and `.toBe('## Todo taff\n\n- Relire la PR (id t3)\n')` | PASS |
| D14 | Todo ids are the ones `complete_todo` takes | memory-tools.controller.test.ts:128, id from `add_todo` → `markdown: expect.stringContaining(`- Appeler Alice (id ${id})`)` | PASS |
| D15 | `open_commitments` as in the startup context | memory-context.core.test.ts:194, `.toBe('## Engagements ouverts\n\n- [[engagements/devis-acme]] — Envoyer le devis (échéance 2026-10-18)\n- [[engagements/sans-date]] — \n')`, closed commitment in the fixture | PASS |
| D16 | `week` renders the `markdown`, else the JSON, else an absent line | `it('writes the week from its markdown, its JSON, or says it is absent')` at memory-context.core.test.ts:220, `.toBe('## Semaine\n\n- Lun 30\n')`, `.toBe('## Semaine\n\n{"genere":"x"}\n')`, `.toBe('## Semaine\n\n- aucune semaine générée\n')` | PASS |
| D17 | `week` reads the state `semaine` | (none found). No test writes a `semaine` state and calls `get_startup_context` with `section: 'week'`. tool-budget.test.ts:156 calls it on the seeded fixture and asserts only the size. Failing case no test catches: `WEEK_STATE_KEY = 'week'` at memory-read.service.ts:65 answers `- aucune semaine générée` while a `semaine` state exists, and every test still passes | FAIL (blocking) |
| D18 | `sources` renders the states as in the startup context | memory-context.core.test.ts:194, `.toBe('## État des sources\n\n- curseurs : {"gmail":"2026-10-15"}\n- dernier scan : null\n')` | PASS |
| D19 | `sources` reads the states `cursors` and `last_scan` | (none found). No test calls `get_startup_context` with `section: 'sources'` against stored states and reads the answer. Failing case: `readStateValue('last_scan')` at memory-read.service.ts:280 mistyped `'lastScan'` answers `- dernier scan : null` while the state is stored, and every test still passes | FAIL (blocking) |
| D20 | `recent_events`: last 30 events as in the startup context | memory-context.core.test.ts:194, `.toBe('## Derniers événements\n\n- 2026-10-16T06:00:00.000Z routine:nuit state.set cursors — scan\n')`; **structural:** the count is the same `listRecentEvents(RECENT_EVENT_COUNT)` the startup context uses, memory-read.service.ts:116 and :286 | PASS |
| D21 | `GET /api/agent/context` answers exactly what it answered before | unchanged `it('writes the exact document')` at memory-context.core.test.ts:101 still passes with `'## État'` at :141; agent.controller.test.ts:248 `it('serves the context, …')` | PASS |
| D22 | Evidence: activation under 5,000 characters on the seeded fixture | `it('lists the skills and activates Talos in one call each, under the measured ceiling')` at tool-budget.test.ts:113, `expect(activation.answer.length).toBeLessThanOrEqual(MAXIMUM_ACTIVATION_ANSWER);` | PASS |
| D23 | Goal: the tool count stays eighteen | `it('lists exactly the eighteen tools, the activation first')` at mcp.controller.test.ts:117; tool-budget.test.ts:61 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Does the diff write? | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -E '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\()'` prints nothing. `readActivation` and `readContextSection` (memory-read.service.ts:244-294) only read | PASS |
| E02 | Per-process state | Module-level state added? | `grep -nE '^\+(let\|const) [a-zA-Z_]+ = new (Map\|Set)\|^\+let '` prints nothing. `CONTEXT_SECTION_READERS` (memory-read.service.ts:266) is a constant record of functions and holds no data | PASS |

## Blocking findings

- C03 — Stryker leaves 3 survivors in the changed cores: `.trim()` in `describeWho` (activation.core.ts:59) has no test with surrounding whitespace, and the `typeof`/`null` guards of `hasMarkdown` (memory-context.core.ts:170-171) are not reached by any distinguishing input.
- D17 — No test stores a `semaine` state and reads it back through `get_startup_context` `week`, so the state key the spec names is unguarded.
- D19 — No test stores `cursors` and `last_scan` and reads them back through `get_startup_context` `sources`, so the state keys are unguarded.

## Non-blocking findings

- B04 — Tool names in `loadable` and state keys in the section readers are repeated literals rather than shared constants.
- B05 — `PREFERENCE_SLUG_PREFIX` (activation.core.ts:10) and `PREFERENCES_PREFIX` (memory-read.service.ts:64) hold the same value under two names, both read in one service.
- B09 — `selectOpenTodosOf` returns a predicate, not the subset its `select…` verb promises.

## Notes

- A00: the plan is absent by design (Tier 1). Files were taken from the diff.
- The spec says `<who>` is "cut at 120 characters". The code keeps 120 characters and appends `…`, so a cut line holds 121. Is the ellipsis intended?
- The spec describes each `loadable` item as `{ what, tool, input }`. The `list_skills` item carries no `input` (activation.core.ts:87), and MEMORY-CONTRACT.md:224 documents `input?`. Should the spec read `input?`?
- `describeWho` cuts the first sentence at any `.`, `!` or `?` followed by whitespace, so a summary opening with an abbreviation such as `M. Dupont, voisin.` gives `M`. Is that acceptable for the people summaries in production?
- Nothing in the repository writes a state named `semaine` (`grep -rn "'semaine'" apps/talos` finds only memory-read.service.ts:65). Is that state written outside this repository, and does its value carry a `markdown` string as the spec assumes?
- `closePeople` keeps any closeness `>= 4`. If the scale allows values above 5, they are kept too. Is closeness bounded at 5 in the schema?

## Verdict: FAIL
