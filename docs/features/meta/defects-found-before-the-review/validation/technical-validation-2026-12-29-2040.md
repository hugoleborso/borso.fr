# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T20:39:03Z
- Round: 1
- Reviewed: d451e57b88d8ae164bdd5908bdc351b6c9e5cd80
- Touched workspaces: root tooling (`scripts/`, `.claude/`, `.husky/`, `.github/`, `patches/`, `stryker.wiring.config.js`, `vitest.wiring.config.js`), `docs/standards/`

0 use cases routed to /visual-validation; out of scope for this report. No site is judged here.

The last report passed, so this is a round 1. The brief asks for the whole tooling diff against `origin/main`, because the sweep was largely rewritten since, so the base is the merge base and not the last `Reviewed:` line. The last report has no blocking finding and no commit dismisses one. `apps/`, `packages/shared/` and the three product specs are left to the other validators. The inventory's *Success* figure is future and has no row.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01 | dantotsu: a-line-could-go-with-every-test-green | docs/dantotsus/a-line-could-go-with-every-test-green.md | `eradication-paths: [scripts/wiring-survivors.sh, …]`; each path exists, and `check-dantotsu-front-matter.ts` accepts the 524 entries | PASS |
| A02 | Row 02 | dantotsu: a-gate-that-recognised-nothing-printed-success | scripts/gates/runner.core.ts:148-152 | `if (mayBeEmpty === undefined) return refuseToAnswer(gate, NOTHING_RECOGNISED);`. On the whole tree the 24 gates `run.ts` judges all hold, exit 0. `--since origin/main` runs the two others, exit 0 | PASS |
| A03 | Row 03 | "both names are read" | scripts/hooks/agent-actions.core.ts:8-37 | `'end the turn': { names: ['mcp__ccd_turn__wrap_up', 'WrapUp'], … }`, `'start a design': { names: ['Artifact', 'mcp__claude-artifacts__guide'], … }` | PASS |
| A04 | Row 03 | "Nothing warns of the next renaming" | scripts/hooks/checks/hook-names-are-offered.core.ts:22-29 | The sentence is no longer true. **Failing case:** a session whose tools hold neither `Artifact` nor a publishing tool gets « These hooks do nothing in this session » at the end of a turn, from this branch's own hook. The row does not name its dantotsu, `four-hooks-waited-for-a-tool-no-session-had` | FAIL (non-blocking) |
| A05 | Row 05, behaviour 5 | the question step writes `- Case:` lines, both validators give each a row, no tool reads it | .claude/skills/specification/SKILL.md:26; .claude/agents/technical-validator.md:107; .claude/agents/visual-validator.md:65 | "Write an answer that settles a situation as a `- Case:` line under its behaviour"; "give each `- Case:` line under a behaviour its own row"; "one row for each `- Case:` line under it". A search of `scripts/` for `Case:` finds no reader | PASS |
| A06 | Behaviour 1 | "A new `scripts/check-*.sh` with no planted defect fails `scripts/planted-defects.test.ts`" | scripts/gates/planted-defects.test.ts:517-520 | `expect(planted).toStrictEqual(listGateNames())`, and `listGateNames` reads `scripts/gates/*.gate.ts` only. **Failing case, run:** an executable `scripts/check-probe.sh` with no planted defect was added, and the 408 tests of `scripts/gates` and of the wiring files passed. The test file the sentence names does not exist either. Either the inventory says a new `.gate.ts`, or a test refuses a `scripts/check-*.sh` | FAIL (blocking) |
| A07 | Behaviour 2 | each gate is silent on its clean case and names its defect | scripts/gates/planted-defects.test.ts:523-531 | `expect(listRefusalsOf(gate, { tree: clean })).toStrictEqual([])`, then `toContain(names)` | PASS |
| A08 | Behaviour 3 | cuts each statement, property, attribute, nested element, chained call, list item, value and condition of every TypeScript file | scripts/changed-wires.core.ts:64-74; stryker.wiring.config.js:30-70 | `if (STATEMENTS_WITH_AN_EFFECT.has(node.type)) return 'statement';` and the seven other kinds, each with its cut in `CUTS` or `DROPPED_LINKS` | PASS |
| A09 | Behaviour 3 | "The implementer runs it on each slice" | .claude/workflows/feature-pipeline.js:284; .claude/skills/route/SKILL.md:37 | `once your code and its tests are written, run \`scripts/wiring-survivors.sh ${work.head}\`` | PASS |
| A10 | Behaviour 3, case 1 | an API file runs against the local Postgres, one cut at a time | scripts/wiring-survivors.ts:51-69 | `run.needsDatabase ? ['--concurrency', '1'] : []`. Run on a line planted in skull-king's `my-games.service.ts`: « Creating 1 test runner process(es) », 70 tests, and the line named with « 5 test(s) call it and pass without it » | PASS |
| A11 | Behaviour 3, case 2 | the smallest piece that holds the line is cut | scripts/changed-wires.core.ts:128 | `wires.findLast((wire) => isOn(line, wire))` | PASS |
| A12 | Behaviour 3, case 3 | a failure that passes the second time does not count as noticed | vitest.wiring.config.js:10 | `{ retry: 1, testTimeout: 20_000 }`. Run on a planted test that fails on its first try only: `log.push('b');` is printed as unnoticed, exit 1 | PASS |
| A13 | Behaviour 4 | one line per cut, the outermost when they nest, exit 1 when there is one | scripts/wiring-survivors.core.ts:75-77; stryker.shared.js:58 | `!listed.some((other) => isNestedIn(location, other.location))`; `thresholds: ZERO_SURVIVING_MUTANTS`. Both live runs exit 1 | PASS |
| A14 | Behaviour 4, case 1 | not TypeScript, nothing to cut, or stopped: named as not graded | scripts/wiring-plan.core.ts:37; scripts/wiring-survivors.ts:85, 94 | `return 'not TypeScript'`; `reason: 'nothing to cut on its changed lines'`; `reason: 'its run stopped before a verdict'` | PASS |
| A15 | Behaviour 4, case 2 | a cut that times out has its line named as not graded | scripts/wiring-survivors.core.ts:100 | `({ status }) => status !== NOTICED && !UNNOTICED.has(status)`. Run on a planted endless loop: `scripts/probe-wire.core.ts:6  turn += 1;  (Timeout)` | PASS |
| A16 | Behaviour 6 | the four hooks answer to the old and the new names | scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts:17; mockup-reads-visual-rules.core.ts:31; mockup-copy.core.ts:114; screens-shown.core.ts:80 | `...onActions('start a session', 'end the turn')`, `...onActions('start a design')`, `...onActions('publish a page')`, `isCallTo('publish a page', name)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | files in scope | The reviewed part changes no source under `apps/` or `infra/`. The one changed glossary, `docs/VOCABULARY.md`, changes a script path that resolves | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | search of the changed `scripts/` sources | No hit | PASS |
| B03 | Lint, types, unused code | `pnpm exec oxlint scripts stryker.wiring.config.js vitest.wiring.config.js`, `pnpm run typecheck:tooling`, `pnpm exec knip` | exit 0, 0, 0 | PASS |
| B04 | `docs/standards/13-dependencies.md`: a library the diff adds has an ADR that shows each row of the threshold | docs/adr/2026-12-29T1806-gates-read-html-and-css-with-parse5-and-postcss.md | One table with the eight rows for `parse5` and `postcss`, and the need the hand-written reader failed | PASS |
| B05 | No refusal lost when the shell gates became TypeScript | old scripts of `origin/main` read beside the new gate, for coupled-lists, app-registration, no-media, dated-records, installed-tools, stylesheet, vocabulary, docs-are-english and spec-records | No rule found missing. The commit form was run on a staged script that pipes `git ls-files` into `head`: `[no-racy-pipelines] scripts/probe-racy.sh:3: pipes a directory walk…`, exit 1 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed 58dec01fcf8205155ccf5836c61ff30b431e70f3 --reporter=verbose`: 73 files, 1547 tests, `planted-defects.test.ts`, `launch-gates.test.ts`, `wiring-survivors.test.ts`, `hook-names-are-offered.core.test.ts` and `stryker-hit-counter.test.ts` among them. `scripts/pre-push-passed.sh` also prints `tooling` for this range | 0 | PASS |
| C02 | root tooling | `node scripts/hooks/check-settings.ts`, `check-repeated-modules.ts --added-since=origin/main`, `check-dantotsu-front-matter.ts`, `check-doc-links.ts` | 0 | PASS |
| C03 | root tooling | Every `*.utils.ts` under `scripts/` has a sibling `*.utils.test.ts` | - | PASS |
| C04 | applications | not run, out of scope: `pnpm-lock.yaml` changes, and the application suites belong to the other validators of this branch | - | not judged |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A new `scripts/check-*.sh` with no planted defect fails | (none found) `it('has a planted defect for every gate, and none for a gate that is gone')` at scripts/gates/planted-defects.test.ts:517 covers a `.gate.ts` only. Same finding as A06 | FAIL (blocking) |
| D02 | 2. Silent on the clean case, names the defect | `it.each(plantedDefects)('$name names $defect')` at scripts/gates/planted-defects.test.ts:523; `toStrictEqual([])` at :527 and `toContain(names)` at :531. The gate that runs Python has its own at :549 | PASS |
| D03 | 3. Each kind of cut | `it('cuts each wire on a changed line, and leaves the others')` at scripts/wiring-survivors.test.ts:214; `expect(await listCuts()).toEqual([…])` lists each kind | PASS |
| D04 | 3. Whatever the file is called | `it.each(…)('grades %s in %s, whatever its name says')` in scripts/wiring-plan.core.test.ts; `toEqual({ runs: [{ directory, needsDatabase, files: [path] }], ungraded: [] })` | PASS |
| D05 | 3, case 1. Runs against the app's local Postgres | `it('names an API file as not graded when its database cannot start')` at scripts/wiring-survivors.test.ts:137; `not.toContain('of-the-shell')` fails if the script stops asking for its own database | PASS |
| D06 | 3, case 1. One cut at a time | (none found) **Failing case, run:** with `['--concurrency', '1']` replaced by `[]` at scripts/wiring-survivors.ts:65, the wiring tests all pass. Two cuts would then share one database | FAIL (blocking) |
| D07 | 3, case 2. The smallest piece | `it('grades the smallest wire that holds a changed line in its middle')` at scripts/changed-wires.core.test.ts:79; `toEqual(['statement 4:4-6:6'])` | PASS |
| D08 | 3, case 3. A test that fails once does not count as noticing | (none found) **Failing case, run:** with `retry: 1` removed at vitest.wiring.config.js:10, the wiring tests all pass. A chance failure would then read as a cut that a test noticed, which is the `editions.ts:130` case of the dantotsu | FAIL (blocking) |
| D09 | 4. One line per cut, the outermost when they nest | `it.each(…)('leaves out a wire of an unnoticed element %s')` at scripts/wiring-survivors.core.test.ts:76 | PASS |
| D10 | 4. Exits 1 when there is one | `it('exits 1 when one run found a line no test would miss, and still makes the others')` at scripts/wiring-survivors.test.ts:96, `toMatchObject({ status: 1 })`; `expect(config.thresholds.break).toBe(100)` in the test at :238 | PASS |
| D11 | 4, case 1. Not TypeScript, or nothing to cut | `it('names each changed file it did not grade')` at scripts/wiring-survivors.test.ts:106, both reasons in the expected output | PASS |
| D12 | 4, case 1. Its run stopped | `it('names the files of a run that stopped before its verdict, and exits 1')` at scripts/wiring-survivors.test.ts:127 | PASS |
| D13 | 4, case 2. A cut that times out | `it('names a cut that no verdict came back for, and never reads it as held')` at scripts/wiring-survivors.core.test.ts:138; `'site/src/Page.tsx:2  isOpen={isOpen}  (Timeout)'` | PASS |
| D14 | 5. `- Case:` lines are written and read | **structural:** instructions to agents, at .claude/skills/specification/SKILL.md:26, .claude/agents/technical-validator.md:107 and .claude/agents/visual-validator.md:65. The inventory says no tool reads the line | PASS |
| D15 | 6. `kaizen-sweep-is-seeded` | `it.each(['mcp__ccd_turn__wrap_up', 'WrapUp'])` at scripts/hooks/checks/kaizen-sweep-is-seeded.core.test.ts:145, and `tools?.test('WrapUp')).toBe(true)` at :42 | PASS |
| D16 | 6. `mockup-reads-visual-rules` | `it('fires on the tools a design starts from only')` at scripts/hooks/checks/mockup-reads-visual-rules.core.test.ts:42, both names at :43 and :45 | PASS |
| D17 | 6. `mockup-copy` | scripts/hooks/checks/mockup-copy.core.test.ts:99-100, both names; `it('reads the files of an artifact publish by the name each is served under')` at :127 | PASS |
| D18 | 6. `screens-shown` | `it('lets a turn end that published an Artifact, sent a file or embedded an image')` at scripts/hooks/checks/screens-shown.core.test.ts:163, with `Artifact` and `publish_files` rows | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The reviewed files write to no database and keep no server state | They are command-line tools, hooks, CI steps and documents, outside `apps/` and `infra/`. The one module-level map, `titlesByRepository` in scripts/gates/vocabulary-paths.gate.ts, is a cache of one short process | PASS |

## Blocking findings

- A06, D01 — the inventory says a new `scripts/check-*.sh` with no planted defect fails a test, and none does. The test file it names does not exist.
- D06 — no test fails when the cuts of an API file stop running one at a time.
- D08 — no test fails when a test that fails once starts to count as noticing a cut.

## Non-blocking findings

- A04 — row 03 says nothing warns of the next renaming, and `hook-names-are-offered` on this branch does.

## Notes

- The inventory is incomplete against the branch. It has no row for `four-hooks-waited-for-a-tool-no-session-had`, `half-of-december-repeated-an-earlier-dantotsu`, the slow mutation run on `main` with its two Stryker patches, or `check-repeated-modules`. They were read and their tests pass, but no claim of the inventory could be checked for them. Should each get its row?
- D06 and D08 are missing tests. Both behaviours were seen working in a real run (A10, A12).
- The tool also names a `.config.ts`, a `.d.ts` and a TypeScript file in no tested workspace as not graded. Behaviour 4 does not list those reasons.
- `docs/standards/12-linting-and-gates.md` still says `coupled-lists` compares the gated suffixes and `app-registration` checks a commitlint scope. The old scripts had already dropped both. Should the sentences go while their lines are being edited?
- The replay table of the dantotsu, its timings and the counts of rows 01, 02 and 05 were not measured again.
- The comparison of old and new gates was made by reading nine of them. The 119 pairs the dantotsu reports were not replayed.

## Verdict: FAIL
