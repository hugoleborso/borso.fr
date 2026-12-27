# Technical validation — Friction inventory of PR #609

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-609
- Base: cff02264ba10e729390f3a2fdbc7d6d34b395cef
- Run at: 2026-12-27T04:25:05Z
- Round: 2
- Reviewed: 6c4d749550926f4874a6616e7b6e063f3b5043f2
- Touched workspaces: root tooling (`scripts/`), `docs/`

The previous report is `technical-validation-2026-12-27-0413.md`, a round 1, FAIL, reviewed at `95fbc493f82308658c56a736020cd1fdd99f83c7`. This round reads only `git diff 95fbc493f..HEAD`, one commit, `6c4d74955`. The other rows stand in the reports of 0357, 0407 and 0413 and are left out. The commit message dismisses no finding. It says it answers A23, D16 and A24, and the two blocking ones have their rows below. A24, non-blocking, is fixed too: its input now prints `refuses a thing named %s` and not `wide`, held at scripts/check-vocabulary-paths.test.ts:378-379. The commit carries new scope, a file round 1 never read, `scripts/quality/test-titles.ts`, which replaces the awk reader. Categories A and D are therefore walked for that file. `git rev-list --merges` prints no commit in the revision. 0 use cases routed to /visual-validation; out of scope for this report. Probes and logs are in the validator's work folder, and `git status --porcelain` printed nothing before the friction line was logged.

The reader of `main` (`8ea69dfb2`) and the reader of HEAD were each run over the 2,458 tracked test files.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A26 | Rows 03 and 04 | The gate reads test titles with the parser the repository installs | scripts/check-vocabulary-paths.sh:11 and :168; scripts/quality/test-titles.ts:8 | `TITLE_READER="$(dirname "$(realpath "${BASH_SOURCE[0]}")")/quality/test-titles.ts"`, `node "$TITLE_READER" "${cited_paths[@]}"` and `const source = parseSource(file, readFileSync(file, 'utf8'));`. `oxc-parser` is at package.json:43, and the CI job installs before it runs the gate (.github/workflows/ci.yml:46, then :117). `bash scripts/check-vocabulary-paths.sh` exits 0 on HEAD | PASS |
| A27 | Rows 03 and 04, dantotsu: « Over the 2,458 tracked test files the parser reads 21,554 titles in 2.7 s » | The numbers are the measured ones | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:86 | Measured: 2,458 files, 21,554 lines printed, 2.4 s here. Every line has its two fields | PASS |
| A28 | Same sentence: « Against the reader of `main` it gains 24 and loses 13: five titles of a `describe.each`, one title `main` had cut at an escaped quote, and seven texts of the gate's own test » | The numbers are the measured ones | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:86 | Measured with `comm` on the two sorted lists: 24 gained, 14 lost. Five are titles of a `describe.each` (for instance apps/pragma/api/src/songs/songs.schema.test.ts:276), one is the cut title of course-map.utils.test.ts, and eight are texts of scripts/check-vocabulary-paths.test.ts. The eighth is `refuses a thing after a computed title`, the fixture line this same commit adds at :353. Introduced: this branch; Fix size: one line, « 14 » and « eight » | FAIL (non-blocking) |
| A29 | Rows 03 and 04, claim of the round-1 row A04; dantotsu: « A call opens a test when what it calls is `it` or `test`, or the result of their `each`, `skipIf`, `runIf` or `for` » | A title the reader of `main` read is still read, and the result of an `each` is read whatever it is called on | scripts/quality/test-titles.ts:5 and :13-14 | `const CURRIED = /^(it\|test)(\.\w+)*\.(each\|skipIf\|runIf\|for)(\.\w+)*$/u;` is tested on the text of what the call is called on. In a chain that text holds a call, `it.runIf(HAS_DATABASE).each`, and the pattern allows no parenthesis. Failing case, played on both readers: `it.skipIf(true).each([1])('skipIf each %s', () => {});` → HEAD prints nothing, `main` prints `skipIf each %s`. Played through the gate on a copy of its test, with the fixture line `it.runIf(HAS_DATABASE).each([1, 2])('refuses a thing chained on %s', () => {});` and a `Held by` line naming that title → exit 1, « a test … does not have », the wall of the dantotsu. Vitest runs the form: a probe file with `it.skipIf(false).each([1, 2])(…)` and `it.runIf(true).each([3])(…)` ran 3 tests, all passed. No tracked test chains `each` after `skipIf` or `runIf` (a grep over the tracked tests finds none). Introduced: this branch (the revision); Fix size: one function, the call read by walking what it is called on down to `it` or `test` through its calls and members, in place of a pattern on its text | FAIL (blocking) |
| A30 | Rows 03 and 04 | A title holding an escaped quote is named by the words vitest prints | scripts/quality/test-titles.ts:17 | `readNodeText(source, title).slice(1, -1)` prints the source text. Failing case: `it('it\'s escaped', () => {});` → prints `it\'s escaped`, so a `Held by` line that names `it's escaped`, the title vitest prints, is refused. One tracked test has the form, `escapes the conservative entity set (& < > " \')` in course-map.utils.test.ts, and no `Held by` line names it. Introduced: pre-existing, the reader of `main` cut that title at the backslash; Fix size: one line, the `value` of a literal and the cooked text of a template | FAIL (non-blocking) |
| A31 | `CLAUDE.md`: a `refactor:` commit that replaces a mechanism names the property the old one had and the new one drops | The commit message names it | commit `6c4d74955` | « The awk reader ran in one process with no Node start. The gate now starts Node once per run, 2.7 s for all 2,458 test files, measured. » Measured here: the gate takes 0.81 s on HEAD and 0.29 s with the reader of round 1 | PASS |
| A32 | Dantotsu, the diff it quotes | The countermeasure quoted is the code | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:78-79 | `+    ' <(if [ "${#cited_paths[@]}" -gt 0 ]; then node "$TITLE_READER" "${cited_paths[@]}"; fi) …`, the line 168 of the script | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R04 | A23 | `6c4d74955` scripts/quality/test-titles.ts:9-17, the awk reader removed from scripts/check-vocabulary-paths.sh. The input of A23, `it.runIf(HAS_DATABASE)(titleOf('a thing'), () => {});` then `it('refuses a thing with no name', …)` then `it('reads a thing', …)` whose body holds `pick(things)('first')`, prints `refuses a thing with no name` and `reads a thing` and not `first`. Its second input, `it.each(CASES)(TITLE, …)` then a test whose body holds `curry(1)('x')`, prints the title of that test and not `x` | PASS |
| R05 | D16 | `6c4d74955` scripts/check-vocabulary-paths.test.ts:352-353, `it.runIf(HAS_DATABASE)(titleOf('a computed title'), () => {});` followed by `it('refuses a thing after a computed title', …)`; `expect(withTitle('refuses a thing after a computed title')).toBe(0);` at :375, `expect(withTitle('a text after it')).toBe(1);` at :376. Red probe: with the script of `95fbc493f` copied over the gate, the test fails at :375, « expected 1 to be +0 » | PASS |

## B. Code cleanliness

No file under `apps/` or `infra/` changed in this revision, and no `VOCABULARY.md` or `INVARIANTS.md`, so the standards checklist has no file to read.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B10 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` over scripts/quality/test-titles.ts and scripts/check-vocabulary-paths.test.ts | `any` prints no line of code. ` as ` prints `as const` alone, inside a fixture text at scripts/check-vocabulary-paths.test.ts:345 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C12 | root tooling | `scripts/pre-push-passed.sh 95fbc493f82308658c56a736020cd1fdd99f83c7` printed `knip oxlint commitlint tooling`, so the `tooling` gate passed on this commit over this range | 0 | PASS |
| C13 | root tooling, the revision's own test, run for the names | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` — names `scripts/check-vocabulary-paths.test.ts`, 32 tests | 0 | PASS |
| C14 | @borso-app/pragma | not run: the revision changes no file of the application | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D17 | A title after a table that calls a returned function with a text (previous A24) | `it('reads the title of an it.each after its table, and never a describe title')` at scripts/check-vocabulary-paths.test.ts:340, fixture at :354; `expect(withTitle('refuses a thing of a %s table')).toBe(0);` at :378 and `expect(withTitle('wide')).toBe(1);` at :379 | PASS |
| D18 | A computed title is no title, and no text inside it is one | same test, fixture at :352; `expect(withTitle('a computed title')).toBe(1);` at :377 | PASS |
| D19 | The reader the gate starts is the one of the repository, from a checkout that is not it | **structural:** `symlinkSync(resolve(import.meta.dirname, GATE), join(directory, 'scripts', GATE));` at scripts/check-vocabulary-paths.test.ts:81, read by `realpath` at scripts/check-vocabulary-paths.sh:11. Every test of the file that expects 0 on a `Held by` line fails when the reader is not found, since a reader that prints nothing refuses every line | PASS |
| D20 | A title under an `each` chained after `skipIf` or `runIf` is read | (none found). No line of the fixture at :342-355 chains two calls before the title. The missing test is the input of A29 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E04 | none | Does the revision write to a database or keep state? | `git diff 95fbc493f..HEAD --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/` or `infra/`. scripts/quality/test-titles.ts holds two module-level patterns and no `let`, `Map` or `Set` | PASS |

## Blocking findings

- A29 — the new reader does not read a title under an `each` chained after `skipIf` or `runIf`. `it.skipIf(true).each([1])('skipIf each %s', () => {});` prints nothing on HEAD, and the reader of `main` prints its title. A `Held by` line naming such a test is refused. Vitest runs the form, and no tracked test has it.
- D20 — no test holds a title under a chained call.

## Non-blocking findings

- A28 — the dantotsu says the parser loses 13 titles against `main`, seven of them texts of the gate's own test. Measured, it loses 14, eight of them such texts.
- A30 — a title with an escaped quote is printed as its source text, `it\'s escaped`, so the words vitest prints do not name it. The reader of `main` cut such a title too.

## Notes

- A file that does not parse prints no title and the reader exits 0: `it('ok one', () => {});` followed by an unclosed `it('broken', () => {` prints nothing. Every `Held by` line on that file is then refused with « a test … does not have ». Should the reader say the file did not parse?
- A template title written over two lines is printed over two lines, the second with no file in front. No tracked test has one. Is that form meant to be refused by the gate?
- The gate's own test starts Node once per `withTitle`, and its last test took 2.5 s here. Is that inside what the `tooling` gate may cost?
- The two questions the report of 0407 left open, on the blueprints of banana-rush and on `isClean` when a hook input has no `cwd`, are untouched by this revision.

## Verdict: FAIL
