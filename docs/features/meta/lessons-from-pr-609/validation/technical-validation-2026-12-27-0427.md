# Technical validation — Friction inventory of PR #609

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-609
- Base: 6c4d749550926f4874a6616e7b6e063f3b5043f2
- Run at: 2026-12-27T04:30:23Z
- Round: 1
- Reviewed: 86881c0ba640ad2d250a5dde1027af6b92a56dd6
- Touched workspaces: root tooling (`scripts/`), `docs/`

The previous report is `technical-validation-2026-12-27-0421.md`, a round 2, FAIL, reviewed at `6c4d74955`. This is therefore a round 1 on the revision made since, one commit, `86881c0ba`, read as `git diff 6c4d74955...HEAD`. The other rows stand in the reports of 0357, 0407, 0413 and 0421 and are left out. The commit answers the two blocking rows of 0421 (A29, D20) and its two non-blocking ones (A28, A30), which are graded below as A33 to A35 and D21 to D22. Its message dismisses one note of 0421, on a file that does not parse, which has its row R06. `git rev-list --merges` prints no commit in the revision. 0 use cases routed to /visual-validation; out of scope for this report. Probes and logs are in the validator's work folder, every probe file is deleted, and `git status --porcelain` printed nothing before this report was written.

The reader of `main` (`8ea69dfb2`), the reader of the base (`6c4d74955`) and the reader of HEAD were each run over the 2,458 files `git ls-files '*.test.ts' '*.test.tsx'` prints.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A33 | Rows 03 and 04, previous A29; dantotsu: « A call opens a test when what it calls is `it` or `test`, with any chain of their modifiers and of their `each`, `skipIf`, `runIf` or `for` calls, such as `it.skipIf(…).each(…)` » | A title under a chain of calls is read, and no text of a table or of a condition is | scripts/quality/test-titles.ts:4-13 and :18 | `/^(it\|test)(\.(only\|skip\|concurrent\|sequential\|fails)\|\.(each\|skipIf\|runIf\|for)\(\))*$/u` is tested on `describeChain(node.callee)`, built from the parsed nodes: `if (node.type === 'CallExpression') return \`${describeChain(node.callee)}()\`;`. Played on both readers: `it.skipIf(true).each([1])('skipIf each %s', …)`, `it.runIf(HAS_DATABASE).each([1, 2])('runIf each %s', …)`, `it.concurrent.skipIf(A).runIf(B).each(['inner text'])('three deep %s', …)` and `it.skipIf(C).concurrent('modifier after a call', …)` → HEAD prints the four titles, the base none of them. HEAD prints neither `inner text`, nor `a text of a condition` from `test.skipIf('a text of a condition')('skipped plain', …)`, nor the title of `describe.skipIf(X).each([1])(…)`, of `other.it(…)`, of `it['skip'](…)` or of `it.todo(…)`. Through the gate, a `Held by` line naming `refuses a thing chained on %s` under `it.runIf(HAS_DATABASE).each([1, 2])(` → exit 0, the input of the previous A29 | PASS |
| A34 | Rows 03 and 04, claim of the round-1 row A04 | No title the reader of the base read is lost | scripts/quality/test-titles.ts:18-23 | Measured with `comm` on the two sorted lists over the 2,458 tracked test files: 21,554 titles each, 2 gained and 2 lost, the same two tests printed as Vitest prints them, `weighs the book pick … 2. c4 …` with its no-break space in place of `\u00a0`, and `escapes the conservative entity set (& < > " ')` in place of `… \')`. `bash scripts/check-vocabulary-paths.sh` exits 0 on HEAD | PASS |
| A35 | Rows 03 and 04, previous A28; dantotsu: « the parser reads 21,554 titles, against 21,546 for the reader of `main`. It gains 25 and loses 17: five titles of a `describe.each`, two titles it now prints as Vitest prints them …, and ten texts of the gate's own test that are no test » | The numbers are the measured ones | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:86 | Measured: 21,554 and 21,546 lines, 25 gained, 17 lost. The 17 are five titles of a `describe.each` (for instance `source tracks of %s`, apps/pragma/api/src/songs/songs.schema.test.ts), the two titles of A34, and ten lines of scripts/check-vocabulary-paths.test.ts | PASS |
| A36 | Rows 03 and 04, previous A30; commit `86881c0ba`: « A title is printed as Vitest prints it, so an escaped quote no longer hides it » | A title written as a quoted text is named by the words Vitest prints | scripts/quality/test-titles.ts:20-21 | `if (title?.type === 'Literal' && typeof title.value === 'string')` then `process.stdout.write(\`${file}\t${title.value}\n\`);`. Played: `it('it\'s escaped', …)` → `it's escaped`; `it("says \"hello\"", …)` → `says "hello"` | PASS |
| A37 | Same sentence of the commit | A title written as a template is named by the words Vitest prints | scripts/quality/test-titles.ts:22-23 | `readNodeText(source, title).slice(1, -1)` still prints the source text of a template. Failing case, played through the gate: a test declared as `` it(`refuses a thing that isn\'t in a template`, () => {}); `` and a `Held by` line naming `refuses a thing that isn't in a template`, the title Vitest prints → exit 1, « a test … does not have ». The line naming `isn\'t` → exit 0. No tracked title holds a backslash under the reader of HEAD (`grep -c '\\'` over its 21,554 lines prints 0). Introduced: pre-existing, the base printed the same; Fix size: one line, the cooked text of a template with no expression | FAIL (non-blocking) |
| A38 | Rows 03 and 04: the reader prints one `file<TAB>title` record per test, which scripts/check-vocabulary-paths.sh:163 reads as `named[$1 "\t" $2]` | A title holding an escaped tab or line break is one record of two fields | scripts/quality/test-titles.ts:21 | `title.value` is the cooked text, so `\t` and `\n` reach the output as the characters. Failing case, played on both readers: `it('real\ttab', () => {});` → HEAD prints three fields, the base two; `it('real\nnewline', () => {});` → HEAD prints two lines, the second with no file, the base one. Played through the gate: a test declared as `it('reads a\tthing', () => {});` and a `Held by` line naming `reads a`, which is no test → exit 0. No tracked title has the form: every one of the 21,554 lines of HEAD has two fields. Introduced: this branch (the revision); Fix size: one line, the tab and the line break written back as their escapes, or such a title refused | FAIL (non-blocking) |
| A39 | Dantotsu: « Its test now holds a title under `skipIf`, under a computed, a typed and a braced table, after a title that is computed, and refuses every text taken from a body or from a table » | The gate's test holds each form named | scripts/check-vocabulary-paths.test.ts:343-357 | `"  it.skipIf(IS_CI).each([1])('refuses a thing chained after %s', () => {});",` at :355 and `"  it('refuses a thing that isn\\'t named', () => {});",` at :356, beside the forms the report of 0421 read | PASS |

## Round-1 findings (round 2 only)

A round 1 on a revision gives the dismissed findings of the previous report their rows.

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R06 | Note of 0421, dismissed in `86881c0ba`: « scripts/quality/test-titles.ts:16 prints nothing for a file that does not parse, and the same commit is refused by the type check that reads that file » | The claim was played on a probe file, `apps/pragma/api/src/songs/probe-broken-0427.test.ts`, holding `it('ok one', () => {});` then an unclosed `it('broken', () => {`. The reader prints nothing and exits 0, as the note said. The two checks `.husky/pre-commit` runs on a staged `.ts` file both refuse it: `scripts/lint-staged-files.sh <file>`, the type-aware oxlint run, prints « Expected `}` but found `EOF` [Error] » and exits 1, and `oxfmt --check <file>` exits 2 with the same words. The claim holds. The check that refuses is the staged lint and the format, a parse error and not a type error | PASS |

## B. Code cleanliness

No file under `apps/` or `infra/` changed in this revision, and no `VOCABULARY.md` or `INVARIANTS.md`, so the standards checklist has no file to read.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B11 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` over scripts/quality/test-titles.ts and scripts/check-vocabulary-paths.test.ts | `any` prints no line. ` as ` prints `as const` inside a fixture text at scripts/check-vocabulary-paths.test.ts:345 and the word of a sentence at :230 | PASS |
| B12 | The tooling type check and the lint, on the two changed files | `node_modules/.bin/tsc -p tsconfig.json --noEmit` and `scripts/lint-staged-files.sh scripts/quality/test-titles.ts scripts/check-vocabulary-paths.test.ts` | both exit 0 and print nothing | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C15 | root tooling | `scripts/pre-push-passed.sh 6c4d749550926f4874a6616e7b6e063f3b5043f2` printed `knip oxlint commitlint tooling`, so the `tooling` gate passed on this commit over this range | 0 | PASS |
| C16 | root tooling, the revision's own test, run for the names | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` — names `scripts/check-vocabulary-paths.test.ts`, 32 tests passed | 0 | PASS |
| C17 | @borso-app/pragma | not run: the revision changes no file of the application | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D21 | A title under an `each` chained after `skipIf` or `runIf` is read (previous D20) | `it('reads the title of an it.each after its table, and never a describe title')` at scripts/check-vocabulary-paths.test.ts:340, fixture at :355; `expect(withTitle('refuses a thing chained after %s')).toBe(0);` at :382. Red probe: with the reader of `6c4d74955` copied over scripts/quality/test-titles.ts, the test fails at :382, « expected 1 to be +0 » | PASS |
| D22 | A title holding an escaped quote is named by the words Vitest prints | same test, fixture at :356; `expect(withTitle("refuses a thing that isn't named")).toBe(0);` at :383. Red probe: with line 21 of the reader printing the source text again, the test fails at :383, « expected 1 to be +0 » | PASS |
| D23 | No text of a table before a chained title is read as a title | **structural:** `if (node.type !== 'CallExpression' \|\| !TEST_OPENER.test(describeChain(node.callee))) continue;` at scripts/quality/test-titles.ts:18. The call that holds a table is called on `it.each` or `it.skipIf`, described with no `()` after its last name, which the pattern refuses. The same test holds it for a table of one call, `expect(withTitle('wide')).toBe(1);` at :381 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E05 | none | Does the revision write to a database or keep state? | `git diff 6c4d74955...HEAD --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/` or `infra/`. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over scripts/quality/test-titles.ts prints nothing: it holds one module-level pattern, `TEST_OPENER`, with no `g` flag | PASS |

## Blocking findings

- none

## Non-blocking findings

- A37 — a title written as a template is still printed as its source text. `` it(`refuses a thing that isn\'t in a template`, …) `` is refused under the title Vitest prints and accepted under `isn\'t`. No tracked title has the form.
- A38 — a title holding an escaped tab or line break is printed with the character itself. `it('reads a\tthing', …)` makes the gate accept a `Held by` line naming `reads a`, and `it('real\nnewline', …)` prints a second line with no file. The base printed one record of two fields for both. No tracked title has the form.

## Notes

- The dismissal of R06 names « the type check ». What refuses a test file that does not parse is the staged lint and the format step, and under `scripts/` the tooling type check too. Should the commit that follows name them so?
- A template title written over two lines is still printed over two lines, as the report of 0421 asked. No tracked test has one.
- The gate's own test starts Node once per `withTitle`, 20 times now, and its last test took 2.6 s here. Is that inside what the `tooling` gate may cost?
- The two questions the report of 0407 left open, on the blueprints of banana-rush and on `isClean` when a hook input has no `cwd`, are untouched by this revision.

## Verdict: PASS
