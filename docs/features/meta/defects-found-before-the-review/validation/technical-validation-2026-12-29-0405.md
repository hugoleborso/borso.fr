# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: b49261a6d8f154b14328809d81d2d5dae7ebe063
- Run at: 2026-12-29T04:05:42Z
- Round: 1
- Reviewed: 4d38f9ef24c7cbd969b6ffdd72c6a3cfb38ec7e6
- Touched workspaces: root tooling (`scripts/`), `docs/`

0 use cases routed to /visual-validation. No site changed.

This is a round 1 on the revision made since [the last report](./technical-validation-2026-12-29-0350.md), a round 2 that failed. It reads `git diff b49261a6d8f154b14328809d81d2d5dae7ebe063...HEAD`, one commit. That commit changes behaviours 3 and 5 and the figures of row 01. The rows on unchanged code stand in the two earlier reports and are left out. The blocking findings of the last report each get a row below. No commit message dismisses a finding.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 3 | "grades the handlers, flags, calls and conditions that hold a changed line" | scripts/changed-wires.core.ts:6-11, 54-57 | `'JSXAttribute', 'ExpressionStatement',` and `range.first <= last && range.last >= first && !bodies.some(isInside)`. Run on skull-king with only line 159 of `ScoresScreen.tsx` changed, the script prints `ScoresScreen.tsx:158  focusWhenPainted(` and exits 1 | PASS |
| A02 | Behaviour 3 | "Inside the body of a function, only the lines that changed count" | scripts/changed-wires.core.ts:52-57 | Holds when the change is inside the body: a changed line 2 of `useEffect(() => {⏎ a();⏎ b();⏎}, [])` gives `[2, 2]`. It does not hold when the change touches the wire outside the body. **Failing case, run:** only line 297 of last-loop-lepin's `CourseMap.tsx` changed, the dependency list of an effect. The range is `281-297` and Stryker makes 17 mutants, so the 15 unchanged lines of the body are graded too. A call there that no test misses is printed although nobody changed it. The cost is extra lines to read, and no wire is lost | FAIL (non-blocking) |
| A03 | Behaviour 5 | "beside each spec that lists behaviours" | scripts/pr/covering-tests.core.ts:2 | `/^#{2,} (?:Behaviou?rs?\|Use cases?)\b/iu`. Over every `docs/features/*/*/spec/spec.md`, no spec with a matching heading counts 0 | PASS |
| A04 | Behaviour 5 | "a row for each rank of the list" | scripts/pr/covering-tests.core.ts:60-63 | `(rank) => !named.has(rank)`, on the ranks 1 to the count | PASS |
| A05 | Row 01 | "128 of 308 blocking findings", "81 failed out of 104" | inventory.md, row 01 | A count of the oldest December report of each feature gives 105 reviewed, 82 failed, 314 blocking rows, 129 under D. Without this feature's own first report (6 blocking, 1 under D), that is 104, 81, 308 and 128 | PASS |

## Blocking findings of the last report

| # | Row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a call or a handler over several lines is never graded | `4d38f9ef2` scripts/changed-wires.core.ts:10. The same case now exits 1 and prints the call (A01 above). `save({⏎ id,⏎})` and `onClose={() =>⏎ save(id)⏎}` give `[1, 3]` for line 2 | PASS |
| R02 | D03, no test for it | `4d38f9ef2` scripts/changed-wires.core.test.ts:75-77 | PASS |
| R03 | A02, `## Behaviour` is asked for no table | `4d38f9ef2` scripts/pr/covering-tests.core.ts:2 | PASS |
| R04 | D05, no test for it | `4d38f9ef2` scripts/pr/covering-tests.core.test.ts:32 | PASS |
| R05 | A03, two rows for one behaviour pass for two | `4d38f9ef2` scripts/pr/covering-tests.core.ts:60-63 | PASS |
| R06 | D06, no test for it | `4d38f9ef2` scripts/pr/covering-tests.core.test.ts:59-62, `checkRows(HELD, HELD)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `git diff --stat` | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed. The two changed `scripts/` sources were read in full against the naming and testing bullets | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as [A-Z][A-Za-z]+'` on the two changed sources | No hit | PASS |
| B03 | Lint and types | `pnpm exec oxlint scripts stryker.wiring.config.js`, `pnpm run typecheck:tooling` | No finding, no error | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed b49261a6d8f154b14328809d81d2d5dae7ebe063 --reporter=verbose`: 4 files, 135 tests, `changed-wires.core.test.ts` and `covering-tests.core.test.ts` among them. `scripts/pre-push-passed.sh` printed no gate for this range | 0 | PASS |
| C02 | root tooling | Every `*.utils.ts` has its test: the diff adds and changes none | - | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. A call that holds a changed line is graded whole | `it.each(…)('grades %s whole, and never the rest of a body')`, rows `a call` and `an awaited call`, at scripts/changed-wires.core.test.ts:74; `toEqual([{ first, last }])` with `[1, 3]` | PASS |
| D02 | 3. A handler that holds a changed line is graded whole | same test, row `a handler with no body` at :77, `[1, 3]`; and `it.each(…)('grades the whole wire that holds %s')` at :39, rows `the opening of a handler` and `the end of a handler`, `[16, 18]` | PASS |
| D03 | 3. A change inside a body grades only its own lines | row `one call of an effect` at :79, `[2, 2]`; and `it.each(…)('keeps to %s')` at :51, rows `the body of a handler` and `the body of a named handler`, `toEqual([{ first: line, last: line }])` | PASS |
| D04 | 5. A spec headed `## Behaviour` is counted | `it.each(…)('reads the first-level items of the section: %j')` at scripts/pr/covering-tests.core.test.ts:27, row at :32; `expect(countBehaviours(spec)).toBe(count)` with 2 | PASS |
| D05 | 5. A row for each rank | `it('names the behaviours no row holds, however many rows there are')` at scripts/pr/covering-tests.core.test.ts:59; `has no row for 2.` on two rows for behaviour 1, and `toContain('has no row for 1, 2.')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff writes to no database and keeps no server state | `git diff --stat` lists no file under `apps/`, `infra/` or `packages/` | PASS |

## Blocking findings

- none

## Non-blocking findings

- A02 — a change to the dependency list of an effect grades the unchanged lines of its body too, where the inventory says only the changed ones count. Introduced: this branch. Either the sentence says so, or the script drops the wires that hold no changed line. The test row `what an effect reads` at scripts/changed-wires.core.test.ts:78 pins today's range under a title that says « never the rest of a body ».

## Notes

- The replay figures the commit changed (579 graded in 5 min 55 s, 13 lines in 2 min 31 s) were not run again.
- `countBehaviours` reads the first matching section only. `docs/features/meta/offline-writes-fail-at-once/spec/spec.md` has a second one, `## Behaviours by application`, whose items get no rank. The line is older than this revision and that spec has shipped. Should a spec with two such sections be asked for both?

## Verdict: PASS
