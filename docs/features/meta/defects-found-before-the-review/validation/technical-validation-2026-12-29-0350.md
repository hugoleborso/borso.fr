# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 5c6256cd2e610fc9a9685c5a89a47b6c95a6ff17
- Run at: 2026-12-29T03:52:44Z
- Round: 2
- Reviewed: b49261a6d8f154b14328809d81d2d5dae7ebe063
- Touched workspaces: root tooling (`scripts/`, `.claude/`, `stryker.wiring.config.js`), `docs/`

0 use cases routed to /visual-validation. No site changed.

This round reads `git diff 167d3ece25b498a22c23d145d7b80c0d126feb27..HEAD`. The fix commits carry new scope: the table of covering tests (behaviour 5), `scripts/html-tags.pl` and `scripts/changed-wires*.ts`. Categories A and D are walked for those. The rows on unchanged code stand in [the round-1 report](./technical-validation-2026-12-29-0320.md). No commit message dismisses a round-1 finding.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | "grades the wires of components and pages that hold a changed line" | scripts/changed-wires.core.ts:16-20 | `if (role === 'test' \|\| type === 'LogicalExpression' \|\| type === 'BinaryExpression') return true;` then `JSXAttribute` only. A call is never widened, and a handler is left out by `!FUNCTIONS.has(…)`. **Failing case, run end to end:** change only line 159 of skull-king's `ScoresScreen.tsx`, the argument of `focusWhenPainted(` opened on line 158. The script prints `0 wire(s) no test would miss` and exits 0. Grading the whole file prints `ScoresScreen.tsx:158  focusWhenPainted(` as a wire no test misses. Same result, on the instrumenter alone, for `save({⏎ id: a,⏎})` and for `onClose={() =>⏎ save(id)⏎}` with line 2 changed: no mutant in range, 1 in the whole file. The header of `wiring-survivors.sh` says « A wire written over several lines is graded whole » | FAIL (blocking) |
| A02 | Behaviour 5 | The table is needed "beside each spec that lists behaviours" | scripts/pr/covering-tests.core.ts:2 | `/^#{2,} (?:Behaviours\|Use cases)\b/iu` does not match the heading `## Behaviour`. **Failing case:** a spec with `## Behaviour` and two numbered items, and no table, gives `[]`, where `## Behaviours` gives the refusal. `## Behaviour` heads 25 of the 187 specs in the tree, each with 3 items or more, and is the section name of the short form in `.claude/agents/technical-validator.md:68` | FAIL (blocking) |
| A03 | Behaviour 5 | "a row a behaviour" | scripts/pr/covering-tests.core.ts:61 | `rows.length < behaviours` counts rows and never reads which behaviour each one names. **Failing case:** a spec with behaviours 1 and 2, and a table whose two rows are both for behaviour 1 (`\| 1 \| a.test.ts \| opens with a code \|`, `\| 1 \| a.test.ts \| opens twice \|`), gives `[]`. Behaviour 2 has no test and the pull request opens, which is the defect the table exists to stop | FAIL (blocking) |
| A04 | Behaviour 5 | "each naming a title its test file holds, or `visual` or `structural` with a reason" | scripts/pr/covering-tests.core.ts:44-47 | `if (title === '') return false;` then `HELD_ELSEWHERE.has(file) \|\| readFile(file)?.includes(title) === true` | PASS |
| A05 | Behaviour 5 | "Opening a pull request that changes an app" | scripts/pr/feature-records.core.ts:161, scripts/hooks/checks/api-change-needs-validation.core.ts:26 | `...(isOpening ? records.filter((path) => FEATURE_SPEC.test(path))…`; the hook passes `true` | PASS |
| A06 | Row 01 | The implementer is asked for the table before the first review | .claude/workflows/feature-pipeline.js:289, .claude/skills/technical-validation/SKILL.md:16 | `` '- commit, run `pnpm exec tsx scripts/pr/check-feature-records.ts --opening`, and write the table of covering tests it asks for. `` | PASS |
| A07 | Row 02, behaviour 2 | The three gates read tags through one reader | scripts/html-tags.pl, scripts/check-non-module-scripts.sh:13, scripts/check-pwa-assets.sh:105, scripts/check-viewport-follows-keyboard.sh:18 | The three gates exit 0 on the real tree. A probe with uppercase names, single quotes, no quotes and a commented tag was read right | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `b49261a6d` docs/dantotsus/the-reviewer-was-the-first-to-walk-the-spec.md: the cell now reads `4, with 13 lines to read in 3 min 8 s on the two files concerned` | PASS |
| R02 | A09 | `3b57baf20` scripts/changed-wires.core.ts. With one line of a three-line `disabled={…}` changed, the range covers the attribute and the instrumenter gives the same 4 mutants as on the whole file. A call over several lines has the same hole, in A01 above | PASS |
| R03 | A11 | `3b57baf20` stryker.wiring.config.js, `isTestStrykerLeaves`. Round 1's own probe, `{isNaming ? <p title="probe">probe</p> : null}` in `HomeScreen.tsx`, now prints line 104 and exits 1 | PASS |
| R04 | A12 | `3b57baf20` stryker.wiring.config.js, `isShorthandFlag`. `<p isCompact>` gives `isCompact={undefined}` | PASS |
| R05 | A13 | `3b57baf20` stryker.wiring.config.js, `isBareCall`. `void save();` and `await save();` each give `undefined` | PASS |
| R06 | D08 | `3b57baf20` scripts/wiring-survivors.test.ts:156. `expect(config.thresholds.break).toBe(100)` fails when the config drops the threshold | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `git diff --name-status` | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as [A-Z][A-Za-z]+'` on the changed `scripts/` sources and `stryker.wiring.config.js` | One hit, prose inside a string at scripts/planted-defects.test.ts:137 | PASS |
| B03 | Lint and types | `pnpm exec oxlint scripts stryker.wiring.config.js`, `pnpm run typecheck:tooling` | No finding, no error | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed 167d3ece25b498a22c23d145d7b80c0d126feb27 --reporter=verbose`: 8 files, 227 tests. `scripts/pre-push-passed.sh` printed no gate for this range | 0 | PASS |
| C02 | root tooling | `pnpm exec vitest run` on the feature's test files and `scripts/pr`, `--reporter=verbose`: 25 files, 574 tests | 0 | PASS |
| C03 | root tooling | Every `*.utils.ts` has its test: the diff adds and changes none | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2. The gates name the newly planted defects | `it.each(…)('$gate names $defect')`; `expect(after.output).toContain(names)` at scripts/planted-defects.test.ts:506. With the round-1 scripts put back, 3 of the new rows fail | PASS |
| D02 | 3. A wire that holds a changed line is graded: conditions and flags | `it.each(…)('grades the whole wire that holds %s')` in scripts/changed-wires.core.test.ts; `expect(widen(line)).toEqual([{ first, last }])`. Also scripts/wiring-survivors.test.ts:65 | PASS |
| D03 | 3. The same for calls and handlers | (none found). No test changes one line of a call written over several, and `it.each(…)('keeps to %s')` pins `the body of a handler` as not widened. Same defect as A01 | FAIL (blocking) |
| D04 | 5. Asked when the pull request opens | `it('is asked of a feature spec when the pull request opens, and never after')` at scripts/pr/feature-records.core.test.ts:70; `toContain('- the test of each behaviour. …')`, then `toEqual([])` | PASS |
| D05 | 5. Beside each spec that lists behaviours | `it.each(…)('reads the first-level items of the section: %j')` at scripts/pr/covering-tests.core.test.ts:27; `expect(countBehaviours(spec)).toBe(count)`. No row holds `## Behaviour`. Same defect as A02 | FAIL (blocking) |
| D06 | 5. A row a behaviour | `it('names a table with fewer rows than behaviours')` at scripts/pr/covering-tests.core.test.ts:58 holds the count only. No test gives enough rows and leaves a behaviour out. Same defect as A03 | FAIL (blocking) |
| D07 | 5. A title its test file holds | `it.each(…)('names a row with %s')` at scripts/pr/covering-tests.core.test.ts:71, rows `a title the file does not hold`, `a file that does not exist`, `no title`; `toEqual([… 'holds no such title.'])` | PASS |
| D08 | 5. `visual` or `structural` with a reason | `it('accepts one row a behaviour, held by a test, the browser or the structure')` at :52, `.toEqual([])`; and the row `no reason` at :71 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes to no database and keeps no server state | `git diff --name-status` lists no file under `apps/`, `infra/` or `packages/` | PASS |

## Blocking findings

- A01, D03 — a changed line inside a call or an expression-bodied handler written over several lines is never graded, and the script exits 0.
- A02, D05 — a spec headed `## Behaviour` is asked for no table. 25 specs of the tree carry that heading.
- A03, D06 — two rows for one behaviour pass for two behaviours, so an untested one goes through.

## Non-blocking findings

- none

## Notes

- The replay figures of PR #595 (4 of 6, 13 lines, 3 min 8 s) and of `last-loop-lepin/screens-fit` (577 graded, 173 lines) were not run again.
- A count of the oldest December report of each feature gives 103 reviewed, 80 failed, 306 blocking rows and 127 under D, against 103, 81, 308 and 128 in the inventory. Is the gap of one report a difference in how the verdict line is read?
- 45 other specs of the tree also count 0 behaviours, with no heading that names behaviours or use cases. The dantotsu declares that limit under *What it lets through*, so it is no finding.

## Verdict: FAIL
