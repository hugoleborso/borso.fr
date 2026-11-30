# Technical validation — Talos MCP discovers its context on demand

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (Tier 1 change), files taken from the diff
- Branch: feat/talos-mcp-lazy-context
- Base: c08559a4257bd650c43e7a87ea2ce2bdde03c0e6
- Run at: 2026-11-30T12:43:27Z
- Round: 2
- Reviewed: 70e19b52c3c18e3bb870be0bdc6a1e26c096e7a9
- Touched workspaces: @borso-app/talos

Round 2 reads only `git diff faebe3dc0c7342c0d39c85aa5aeef0c244806c2e..HEAD`, one commit (`70e19b5`, "fix(talos): answer the round-1 findings on the lazy MCP context"). It carries no new scope. It touches seven files under `apps/talos/api/src/` and two spec sentences. HEAD did not move during the review, and lint, tests and Stryker ran in the working tree at the reviewed SHA. No merge commit sits above the base. 0 use cases routed to /visual-validation; out of scope for this report. The plan is absent by design and was already recorded in round 1 (A00), so this report repeats no plan row.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 1, `<who>` (amended) | Cut at 120 characters followed by `…` | apps/talos/api/src/memory/activation.core.ts (`describeWho`, unchanged by the fix) | spec now reads "cut at 120 characters followed by `…`"; code `` `${sentence.slice(0, WHO_LIMIT)}${ELLIPSIS}` `` with `const ELLIPSIS = '…';` | PASS |
| A02 | Behaviours 1, `loadable` (amended) | `{ what, tool, input? }`, the skills item the one without `input` | apps/talos/api/src/memory/activation.core.ts:90 | `{ what: 'skills', tool: SKILLS_TOOL },` and every other item carries `input: { section }` or `input: { slug }` (:82-88) | PASS |
| A03 | Behaviours 2, `week` | Still reads state `semaine`, renders `markdown`, else JSON, else absent line | apps/talos/api/src/memory/memory-context.core.ts:172-176 | `if (week === null) return [WEEK_ABSENT_LINE]; if (typeof week !== 'object') return [stringifyState(week)]; return [hasMarkdown(week) ? week.markdown.trim() : stringifyState(week)];`. A non-object (string, number) still goes to `stringifyState`, as before the refactor | PASS |
| A04 | Behaviours 2, `sources` | Still reads states `cursors` and `last_scan` | apps/talos/api/src/memory/memory-read.service.ts:65-66, :280-281 | `const CURSORS_STATE_KEY = 'cursors'; const LAST_SCAN_STATE_KEY = 'last_scan';` / `readStateValue(CURSORS_STATE_KEY), readStateValue(LAST_SCAN_STATE_KEY),` | PASS |
| A05 | Behaviours 3 | `GET /api/agent/context` answers what it answered before | apps/talos/api/src/memory/memory-read.service.ts:112, :116, :128-129 | `listDocumentsUnder(PREFERENCE_SLUG_PREFIX)` (same value `'preferences/'` as the removed `PREFERENCES_PREFIX`), `listStates([CURSORS_STATE_KEY, LAST_SCAN_STATE_KEY])`, same literals | PASS |
| A06 | Goal | Tool names unchanged, eighteen tools | apps/talos/api/src/memory/activation.core.ts:11-13; memory-tools.controller.ts:40, :72, :88 | `CONTEXT_SECTION_TOOL = 'get_startup_context'`, `DOCUMENT_TOOL = 'read_document'`, `SKILLS_TOOL = 'list_skills'`, used as `name:` in place of the same literals | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03 (blocking), 3 Stryker survivors | `70e19b5` activation.core.test.ts:91 `expect(describeWho(' Amie. ')).toBe('Amie');`; memory-context.core.ts:168-176 `hasMarkdown(value: object)` drops the unreachable `typeof`/`null` guards, the `typeof week !== 'object'` narrowing now lives in `renderWeekLines`. `scripts/mutate-changed.sh $(git rev-parse faebe3d…) apps/talos` exit 0: 242 killed, 0 survived, score 100.00. No `Stryker disable` added | PASS |
| R02 | D17 (blocking), state `semaine` unguarded | `70e19b5` memory-tools.controller.test.ts:139 `it('reads the week and the sources from their stored states')` writes `{ op: 'state.set', key: 'semaine', value: { markdown: '- **Lun 30** · daily' } }` and asserts `.toEqual({ markdown: '## Semaine\n\n- **Lun 30** · daily\n' })` at :149. A wrong key answers `- aucune semaine générée` and fails it. Passed in C02 | PASS |
| R03 | D19 (blocking), states `cursors` and `last_scan` unguarded | same test, writes both states and asserts `'## État des sources\n\n- curseurs : {"gmail":"2026-11-30"}\n- dernier scan : {"par":"brief"}\n'` at :152-155. A mistyped key answers `null` on that line and fails it | PASS |
| R04 | B04 (non-blocking), tool names and state keys repeated as literals | `70e19b5` activation.core.ts:11-13 constants read by both `listLoadable` (:82, :87, :90) and the tool definitions (memory-tools.controller.ts:40, :72, :88); memory-read.service.ts:65-66 state keys read at :116, :128-129, :280-281 | PASS |
| R05 | B05 (non-blocking), two constants for `'preferences/'` | `70e19b5` removes `PREFERENCES_PREFIX`; `grep -n PREFERENCE memory-read.service.ts` shows only the imported `PREFERENCE_SLUG_PREFIX` at :7, :112, :254 | PASS |
| R06 | B09 (non-blocking), `selectOpenTodosOf` returns a predicate | `70e19b5` memory-context.core.ts:90 `function buildOpenTodoFilter(list: string)`, both call sites renamed (:100, :198) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <7 changed .ts files>` | exit 0, no diagnostics | PASS |
| B02 | Unused exports | `pnpm knip` | exit 0; the three new tool-name exports are read by memory-tools.controller.ts through the agent.service.ts re-export | PASS |
| B03 | No abbreviations / 1-letter locals | read the diff hunks in full | none found | PASS |
| B04 | Magic numbers and strings are named constants | read the diff hunks in full | the state keys and tool names are now constants; no new literal | PASS |
| B05 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep ' as '` on changed files | matches only inside tool description strings (memory-tools.controller.ts:42, :50, :74, :82, :98, :106); no assertion, no `any` | PASS |
| B06 | `noUncheckedIndexedAccess` | read the diff hunks | no index access added | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none (API-only diff) | PASS |
| B08 | Standards checklist: a `build…` verb returns what it says (01-naming.md) | read in full | `buildOpenTodoFilter` returns the filter predicate it names | PASS |
| B09 | Standards checklist: layer imports | read agent.service.ts:168 | `export { CONTEXT_SECTION_TOOL, DOCUMENT_TOOL, SKILLS_TOOL } from '../memory/activation.core';` follows the file's existing re-export block (`export { … runMemoryQuery, }` at :160-166), so the controller still imports from its service alone | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse faebe3d…) --coverage --reporter=verbose` | 0; 3 files (memory-context.core.test.ts, activation.core.test.ts, agent.schema.test.ts), 27 tests including `describeWho > trims the spaces around the sentence`; coverage 100% statements, branches, functions, lines | PASS |
| C02 | @borso-app/talos | `DATABASE_URL=$(../../scripts/local-postgres.sh start talos) pnpm run test:e2e --changed $(git rev-parse faebe3d…) --reporter=verbose` from apps/talos | 0; 28 files, 215 tests, including `memory read tools (back-e2e) > reads the week and the sources from their stored states` | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse faebe3d…) apps/talos` | 0; 2 files, 242 mutants killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/talos | `*.utils.ts` sibling tests | no `*.utils.ts` changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | `week` reads the state `semaine` and renders its `markdown` | `it('reads the week and the sources from their stored states')` at apps/talos/api/src/agent/memory-tools.controller.test.ts:139, `expect((await callTool(assistant, 'get_startup_context', { section: 'week' })).body).toEqual({ markdown: '## Semaine\n\n- **Lun 30** · daily\n' })` at :149 | PASS |
| D02 | `sources` reads the states `cursors` and `last_scan` | same test, :152-155, `markdown: '## État des sources\n\n- curseurs : {"gmail":"2026-11-30"}\n- dernier scan : {"par":"brief"}\n'` | PASS |
| D03 | `<who>` is trimmed (first sentence of the summary) | `it('trims the spaces around the sentence')` at apps/talos/api/src/memory/activation.core.test.ts:91, `expect(describeWho(' Amie. ')).toBe('Amie');` | PASS |
| D04 | `week` renders JSON when the value has no `markdown`, and the absent line for no state | unchanged `it('writes the week from its markdown, its JSON, or says it is absent')` in memory-context.core.test.ts, `.toBe('## Semaine\n\n{"genere":"x"}\n')` and `.toBe('## Semaine\n\n- aucune semaine générée\n')`; still passes after the `hasMarkdown` refactor (C01) | PASS |

The other use cases were covered in round 1 (D01-D16, D18, D20-D23) on code this diff does not touch beyond renames, and C01 and C02 rerun those tests green.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Does the fix diff write? | `git diff faebe3d..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| grep -E '^\+.*(insert\(\|update\(\|delete\(\|onConflict\|transaction\()'` prints nothing. The new test writes through the existing `writeMemory` helper only | PASS |
| E02 | Per-process state | Module-level state added? | The diff adds only `const` string constants (`CURSORS_STATE_KEY`, `LAST_SCAN_STATE_KEY`, `CONTEXT_SECTION_TOOL`, `DOCUMENT_TOOL`, `SKILLS_TOOL`); no `let`, `Map` or `Set` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- The fix commit answers the round-1 notes, which were questions, not findings. The closeness bound holds: apps/talos/api/src/memory/INVARIANTS.md:14 says closeness "runs from 0 to 5 for every kind (`CLOSENESS_SCALE`, `domain/closeness.core.ts`)". The claims that production's `semaine` state holds `{ genere, markdown }` and that no close-person summary opens with an abbreviation were measured through Talos's own SQL tool, which this review did not call. They are recorded as the commit states them.
- The working tree holds one staged, uncommitted file, `docs/kaizen/feat/talos-mcp-lazy-context.md`. No test reads it.

## Verdict: PASS
