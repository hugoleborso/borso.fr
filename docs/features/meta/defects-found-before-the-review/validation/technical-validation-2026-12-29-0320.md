# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 5c6256cd2e610fc9a9685c5a89a47b6c95a6ff17
- Run at: 2026-12-29T03:36:00Z
- Round: 1
- Reviewed: 167d3ece25b498a22c23d145d7b80c0d126feb27
- Touched workspaces: root tooling (`scripts/`, `.claude/`, `stryker.wiring.config.js`, `vitest.wiring.config.ts`), `docs/`

0 use cases routed to /visual-validation. No site changed.

Category A takes the inventory's four rows and five behaviours. Category D takes the five behaviours, split by claim. The inventory's *Success* target is future and has no row.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, dantotsu | The dantotsu records the replay that proves the countermeasure | docs/dantotsus/the-reviewer-was-the-first-to-cut-a-wire.md:89 | `\| PR #595 \| 6 \| REPLAY595 \|`. The cell holds an unfilled placeholder. A reader who asks how many of the 6 behaviours of PR #595 the script prints gets the word `REPLAY595` | FAIL (blocking) |
| A02 | Row 01 | "128 of 308 blocking findings", "the 81 failed technical reports of December" | inventory.md, row 01 and *Success* | The tree holds 257 failed December reports, 174 of them round 1. Counting blocking table rows gives 816 in all, 334 under D, and for round 1 581 and 243. So 81 is a subset, and neither the inventory nor the dantotsu says which. The *Success* baseline (128 / 81 = 1.6 a report) cannot be read again the same way. The same count over all round-1 failures gives 1.4 | FAIL (non-blocking) |
| A03 | Row 02 | 18 of 27 shell gates had no test | base tree | `git grep` of each gate name over `*.test.ts` and `*.test.js` at the base finds none for 18 of 27 | PASS |
| A04 | Row 02 | 3 gates accepted their own defect, and are fixed | scripts/check-non-module-scripts.sh:15, scripts/check-pwa-assets.sh:47, scripts/check-viewport-follows-keyboard.sh:18 | With the three base scripts put back, `planted-defects.test.ts` gives `3 failed \| 39 passed (42)`, one failure per gate. With the branch's scripts, 42 pass and the three gates exit 0 on the real tree | PASS |
| A05 | Row 03, behaviour 5 | The four hooks read the old and the new names | kaizen-sweep-is-seeded.core.ts:6, mockup-reads-visual-rules.core.ts:33, mockup-copy.core.ts:88, screens-shown.core.ts:29 | `new Set(['mcp__ccd_turn__wrap_up', 'WrapUp'])`; `/^(Artifact\|mcp__claude-artifacts__guide)$/u`; `/^(Artifact\|mcp__claude-artifacts__publish_files)$/u`; `'mcp__claude-artifacts__publish_version'`. The `PreToolUse` matcher at .claude/settings.json:33 carries the three new `PreToolUse` names | PASS |
| A06 | Row 04 | 8 hooks have no recorded firing, three of them written on 2026-12-26 or later | `node scripts/hooks/firings.ts report` | 8 lines read `0 never`. `feature-is-finished` and `session-title-is-the-operators` were added on 2026-12-27, `unfinished-checks-are-no-verdict` on 2026-12-26 | PASS |
| A07 | Behaviour 1 | A new `scripts/check-*.sh` with no planted defect fails the test | scripts/planted-defects.test.ts:456 | An empty `scripts/check-zz.sh` made the test fail with `-   "check-zz.sh",` | PASS |
| A08 | Behaviour 2 | Each gate accepts its clean case and names its planted defect | scripts/planted-defects.test.ts:459-487 | `expect(before.status).toBe(0)`, then `expect(after.output).toContain(names)`. 41 rows pass | PASS |
| A09 | Behaviour 3 | It grades the changed lines of components and pages | scripts/wiring-survivors.sh:31-43 | The script passes the hunk's bare lines to `--mutate`, and Stryker keeps a mutant only when it lies whole inside the range (`locationIncluded`). **Failing case:** the base has `disabled={` / `a === null \|\|` / `}` over several lines and the branch adds the line `b`. Instrumenting that component with the range of the line `b` gives `[]`, and the whole file gives 5 mutants. The new half of the condition is never cut and the script says nothing. `mutate-changed.sh` documents this trap in its header and widens to the statement with `changed-statements.ts` | FAIL (blocking) |
| A10 | Behaviour 3 | And no other file | scripts/wiring-survivors.sh:28-29 | `is_screen='\.tsx$'`, `is_graded_elsewhere='\.(test\|hook)\.tsx$'` | PASS |
| A11 | Behaviour 4 | It prints one line per wire no test would miss, and exits 1 when there is one: conditions | stryker.wiring.config.js:61 | The config keeps Stryker's `ConditionalExpression`, which cuts `if` tests and boolean operators and leaves the test of a ternary alone. `isDroppableComponent` needs an element as direct parent, so the component inside the ternary is not cut either. **Failing case, run end to end:** `{isNaming ? <p title="probe">probe</p> : null}` added to skull-king's `HomeScreen.tsx`, with no test. The script prints `Instrumented 1 source file(s) with 0 mutant(s)`, `0 wire(s) no test would miss`, and exits 0. The same line written `isNaming && <p …>` is printed and exits 1. `{isOpen ? <Sheet /> : null}` also gives no mutant. 454 lines of the apps' `.tsx` open such a ternary on a bare name (grep) | FAIL (blocking) |
| A12 | Behaviour 4 | Same: flags | stryker.wiring.config.js:20-27 | `readAttributeName` answers only for a value in braces. **Failing case:** `<p isCompact>x</p>` gives no mutant, while `<p isCompact={true}>x</p>` gives `undefined`. A shorthand flag whose removal leaves the suite green is not named, unless its whole component goes unnoticed too. 69 lines of the apps' `.tsx` hold only such a flag (grep) | FAIL (blocking) |
| A13 | Behaviour 4 | Same: calls | stryker.wiring.config.js:33-38 | `isBareCall` needs the call to be the statement itself. **Failing case:** `void save();` and `await save();` as statements give no mutant, so a dropped `void queryClient.invalidateQueries()` in a component body is not named. 126 lines of the apps' `.tsx` start a statement with `void <call>(` (grep) | FAIL (blocking) |
| A14 | Behaviour 4 | The outermost wire when they nest | scripts/wiring-survivors.core.ts:40 | `ranges.filter((range) => !ranges.some((other) => isNestedIn(range, other)))` | PASS |
| A15 | Row 01 | The implementer runs it before the first review | .claude/workflows/feature-pipeline.js:288, .claude/skills/technical-validation/SKILL.md:16 | `` run \`scripts/wiring-survivors.sh ${gradedFrom} apps/<app>\` the same way for each app whose components changed `` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a comment documents something the code cannot say, and is not a restatement, a history note, or a description of what the code does not do" | read in full | `each prop and each bare call becomes` … `each condition turns true then false` at scripts/wiring-survivors.sh:9-11. The config cuts only the props of `PROP_A_TEST_CAN_MISS`, so `label={label}` is never cut, and a ternary's condition is not either. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, every other `reviewer` bullet | read in full | No changed source file sits under `apps/` or `infra/`, and no `VOCABULARY.md` or `INVARIANTS.md` changed. The changed `scripts/` files were read against the naming and testing bullets | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as [A-Z]…"` on the changed `.ts` and `.js` files | Two hits, both prose inside strings | PASS |
| B04 | Lint and types | `pnpm exec oxlint` on the new files, `pnpm run typecheck:tooling` | No finding, no error | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh 5c6256cd…` prints `knip oxlint commitlint tooling`, so the `tooling` run is not repeated | 0 | PASS |
| C02 | root tooling | `pnpm exec vitest run` on the 8 test files of the feature, `--reporter=verbose`: 173 tests | 0 | PASS |
| C03 | every app, through `vitest.wiring.config.ts` | `pnpm exec vitest run --config ../../vitest.wiring.config.ts` in each `apps/*`: all nine site suites pass, so the script can grade each app | 0 | PASS |
| C04 | root tooling | Every `*.utils.ts` has its test: the diff adds and changes none | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. A gate with no planted defect fails | `it('has a planted defect for every check script, and none for a script that is gone')` at scripts/planted-defects.test.ts:453; `expect(Object.keys(PLANTED_DEFECTS).toSorted()).toStrictEqual(gates.toSorted())` | PASS |
| D02 | 2. Each gate accepts its clean case | `it.each(…)('$gate names $defect')` at scripts/planted-defects.test.ts:459; `expect(before.status).toBe(0)` | PASS |
| D03 | 2. Each gate names its planted defect | same test; `expect(after.output).toContain(names)` at :486 | PASS |
| D04 | 3. Grades the changed lines | `it('grades the changed lines of a page, and the whole of a new component')` at scripts/wiring-survivors.test.ts:55; `--mutate site/src/Page.tsx:2-2,site/src/Page.tsx:5-6,site/src/New.tsx`. It pins the ranges, not what Stryker cuts in them, which is how A09 passes | PASS |
| D05 | 3. No other file | `it('runs nothing for a removed line, a test, a hook or a plain module')` at scripts/wiring-survivors.test.ts:66; `no line of a component or page changed since main` | PASS |
| D06 | 4. One line per wire no test would miss | `it('names a line once when several of its wires go unnoticed')` in scripts/wiring-survivors.core.test.ts; `.toEqual(['site/src/Page.tsx:2  isOpen={isOpen}'])`. The wires cut are pinned by `it('cuts a call, a component, a handler and a condition, and no drawing or label')` at scripts/wiring-survivors.test.ts:127, whose only condition is `label === null` | PASS |
| D07 | 4. The outermost one when they nest | `it.each(…)('leaves out a wire of an unnoticed element %s')` in scripts/wiring-survivors.core.test.ts; `lines.map((line) => …)` | PASS |
| D08 | 4. Exits 1 when there is one | (none found). The exit code comes from `thresholds.break: 100` of `stryker.shared.js`, and no test reads it through `stryker.wiring.config.js`. Adding `thresholds: { break: null }` to that config makes the script exit 0 on a survivor, and every test stays green. The real run does exit 1 today (end-to-end probe of A11) | FAIL (blocking) |
| D09 | 5. `kaizen-sweep-is-seeded`, both names | `it.each(['mcp__ccd_turn__wrap_up', 'WrapUp'])` in kaizen-sweep-is-seeded.core.test.ts:145; `toEqual({ kind: 'refuse', …` | PASS |
| D10 | 5. `mockup-reads-visual-rules`, both names | `it.each(…)('answers the artifact guide called with %o with %s')` in mockup-reads-visual-rules.core.test.ts; `expect(mockupReadsVisualRules.run(guide, fakeWorld([])).kind).toBe(kind)`. The old name keeps its own tests | PASS |
| D11 | 5. `mockup-copy`, both names | `it('reads the files of an artifact publish by the name each is served under')` in mockup-copy.core.test.ts:118; `toContain('  /abs/a.dc.html: 30 words')`, and `tools?.test('mcp__claude-artifacts__publish_files')` | PASS |
| D12 | 5. `screens-shown`, both names | `it('lets a turn end that published an Artifact, sent a file or embedded an image')` in screens-shown.core.test.ts:163; the loop over the three names, `.toBe(false)` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes to no database and keeps no server state | `git diff <base>...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts' apps infra packages` prints nothing | PASS |

## Blocking findings

- A01 — the dantotsu ships the placeholder `REPLAY595` where the result of the PR #595 replay belongs.
- A09 — a line added inside a condition written over several lines is never cut, because Stryker drops a mutant that leaves the range.
- A11 — a condition written as a ternary, and the component inside it, are never cut: the script printed 0 wires and exited 0 on an untested one.
- A12 — a shorthand flag such as `isCompact` is never cut.
- A13 — `void call();` and `await call();` are never cut.
- D08 — no test fails when the script stops exiting 1 on a survivor.

## Non-blocking findings

- A02 — the 81 reports are a subset of the 257 failed ones of December, and nothing says which.
- B01 — the header of `wiring-survivors.sh` says each prop and each condition is cut, which the config does not do.

## Notes

- Does `mcp__claude-artifacts__publish_files` send `files` as a list of `{ as, path }`? `mockup-copy` depends on that shape, and the only evidence on the branch is the test's own fixture. Its schema was not visible to this review.
- `stryker.wiring.config.js` pushes into Stryker's internal `allMutators` and replaces `expressionMutantPlacer.canPlace`. Will a Stryker upgrade that moves these files be noticed? The test at scripts/wiring-survivors.test.ts:127 imports the config, so a moved path fails it.
- `check-non-module-scripts.sh` dropped the comment on BSD/macOS portability and now calls `xargs --no-run-if-empty`. Does the operator still run the hooks on a Mac whose `xargs` lacks that long option? It was not tested here.
- The dantotsu's timings and its mutant counts for `last-loop-lepin/screens-fit` were not run again.

## Verdict: FAIL
