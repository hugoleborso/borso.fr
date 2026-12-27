# Technical validation — Friction inventory of PR #609

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-609
- Base: cff02264ba10e729390f3a2fdbc7d6d34b395cef
- Run at: 2026-12-27T04:16:20Z
- Round: 1
- Reviewed: 95fbc493f82308658c56a736020cd1fdd99f83c7
- Touched workspaces: root tooling (`scripts/`), `docs/`

The previous report is `technical-validation-2026-12-27-0407.md`, a round 2, FAIL, reviewed at `cff02264ba10e729390f3a2fdbc7d6d34b395cef`. This is therefore a round 1 on the revision made since, one commit, `95fbc493f`, which rewrites the title reader of `scripts/check-vocabulary-paths.sh`, its test and its dantotsu. The other rows stand in the reports of 0357 and 0407 and are left out. The commit message dismisses no finding of the previous report. It says it fixes R03, A19, D10 and D11, and each has its row below. `git rev-list --merges` prints no commit above the base. 0 use cases routed to /visual-validation; out of scope for this report. Probes and logs are in the validator's work folder, and `git status --porcelain` prints nothing.

The readers of `main` (`8ea69dfb2`), of round 2 (`cff02264b`) and of HEAD were each run over the 2,458 tracked test files, and the result of HEAD was compared with a list built by `oxc-parser` from the same files.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A20 | Rows 03 and 04, previous R03 | A title under `each` is no longer a text of a body of one line | scripts/check-vocabulary-paths.sh:33 | `if (!match(rest, (curried ? "\\)\\([ ]*" : "^[ ]*") QUOTED)) continue`. The input of R03, `it.each(CASES)('refuses a thing in one line of %s', (one) => expect(curry(one)('one line')).toBe(1));`, prints its title on HEAD, where the reader of round 2 printed `one line` | PASS |
| A21 | Rows 03 and 04, previous A19 | A title under a table that holds a brace is read | scripts/check-vocabulary-paths.sh:30-33 | `while (match(rest, /(^\|[^A-Za-z0-9_.$])(it\|test)(\.(only\|skip\|concurrent\|sequential\|fails\|each\|skipIf\|runIf))*[(<]/))`. Over the tracked files HEAD prints the four titles round 2 lost: `leaves %s alone` (infra/cdk/src/internal/migration-runner/statement-rewrites.utils.test.ts), and those of deck-game-machine.utils.test.ts, refused-forms.test.tsx and latest-text-save.hook.test.tsx | PASS |
| A22 | Rows 03 and 04, dantotsu the-test-a-held-by-line-could-not-name | Over the tracked tests the reader reads every title of an `it` or a `test`, and « finds 28 titles the reader of `main` missed and loses 5, each the title of a `describe.each` » | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:87 | Measured: 28 titles are on HEAD and not on `main`. Five real titles are on `main` and not on HEAD, and the parser lists none of the five as an `it` or a `test` (for instance `describe.each(['fr', 'en'] as const)('the sentence that explains each card, in %s'` at apps/archipel/site/src/i18n/card-help.test.ts:105). Of the 21,551 titles the parser reads, HEAD misses one, `escapes the conservative entity set (& < > " \')` in course-map.utils.test.ts, whose escaped quote the reader of `main` missed too | PASS |
| A23 | Rows 03 and 04, claim of the round-1 row A04 | A title the reader of `main` read is still read | scripts/check-vocabulary-paths.sh:33 | Same line. Under `each`, `skipIf` or `runIf` the pattern has no anchor, so when the title is not a quoted text the reader runs on to the first `)('…'` anywhere later in the file and drops every test in between. Failing case, played on the three readers: `it.runIf(HAS_DATABASE)(titleOf('a thing'), () => {});` then `it('refuses a thing with no name', () => {});` then `it('reads a thing', () => {` with `expect(pick(things)('first')).toBe(1);` in its body → HEAD prints the one title `first`, where `main` and round 2 print `refuses a thing with no name` and `reads a thing`. The same with `it.each(CASES)(TITLE, (one) => {…});` followed by a test whose body holds `curry(1)('x')` → HEAD prints `x` for that test. A `Held by` line naming either lost test is refused with « a test … does not have », the wall of the dantotsu, and a line naming `first` is accepted. No tracked test has a title that is not a quoted text (the parser finds none). Introduced: this branch (the revision); Fix size: one line, the title read only when it follows the first `)(` at once, and the search started again from the call otherwise | FAIL (blocking) |
| A24 | Rows 03 and 04, dantotsu: « takes the text after the first `)(` that follows » | A title under a computed table is read whatever the table | scripts/check-vocabulary-paths.sh:33 | Failing case: `it.each(tableOf(KIND)('wide'))('refuses a thing named %s', () => {});` → HEAD prints `wide`, round 2 printed the title, `main` printed nothing. Nothing that `main` read is lost, and no tracked test has a table that calls a returned function with a text. Introduced: this branch; Fix size: one function, were the table read by matching its parentheses | FAIL (non-blocking) |
| A25 | Dantotsu, the diff it quotes | The countermeasure quoted is the code | docs/dantotsus/the-test-a-held-by-line-could-not-name.md:78-80 | `+curried = substr(rest, RSTART, RLENGTH) ~ /(each\|skipIf\|runIf)[(<]$/` and `+if (!match(rest, (curried ? "\\)\\([ ]*" : "^[ ]*") QUOTED)) continue`, the lines 31 and 33 of the script | PASS |

## B. Code cleanliness

No file under `apps/` or `infra/` changed in this revision, and no `VOCABULARY.md` or `INVARIANTS.md`, so the standards checklist has no file to read.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B08 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` over scripts/check-vocabulary-paths.test.ts | no line printed | PASS |
| B09 | `bash scripts/check-vocabulary-paths.sh` | run on HEAD | exit 0, « every Held by names a test that exists ». The line under Song, `%s sent again names as seen what the phone holds then` (apps/pragma/api/src/songs/INVARIANTS.md:125), is among the titles HEAD reads | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C09 | root tooling | `scripts/pre-push-passed.sh cff02264ba10e729390f3a2fdbc7d6d34b395cef` printed `knip oxlint commitlint tooling`, so the `tooling` gate passed on this commit over this range | 0 | PASS |
| C10 | root tooling, the revision's own test, run for the names | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts --reporter=verbose` — names `scripts/check-vocabulary-paths.test.ts`, 32 tests | 0 | PASS |
| C11 | @borso-app/pragma | not run: the revision changes no file of the application | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D13 | Previous D10: a title read before is still read when the body of the test is one expression | `it('reads the title of an it.each after its table, and never a describe title')` at scripts/check-vocabulary-paths.test.ts:340, fixture at :349; `expect(withTitle('refuses a thing in one line of %s')).toBe(0);` and `expect(withTitle('one line')).toBe(1);` at :368-369. The reader of round 2 prints `one line` and not the title for this file, so both lines fail on it | PASS |
| D14 | Previous D11: a title under a table that holds a brace | same test, fixture at :350, `it.each([{ name: 'a' }].map((one) => ({ ...one })))('refuses a thing braced in %s'`; `expect(withTitle('refuses a thing braced in %s')).toBe(0);` at :370. The reader of round 2 prints no such title | PASS |
| D15 | A title under a typed table, `it.each<…>(` | same test, fixture at :351; `expect(withTitle('refuses a thing of type %s')).toBe(0);` at :371. Red probe on a copy of the reader: `[(<]` made `[(]` at line 30 and 31 → the title is no longer printed | PASS |
| D16 | A test that follows a curried call whose title is not a quoted text keeps its title | (none found). Every curried call of the fixture at :343-351 has a quoted title. The missing test is the input of A23 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E03 | none | Does the revision write to a database or keep state? | `git diff cff02264b..HEAD --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/` or `infra/` | PASS |

## Blocking findings

- A23 — under `each`, `skipIf` or `runIf` with a title that is not a quoted text, the reader runs on to the first `)('…'` of the file and drops the tests in between. `it.runIf(HAS_DATABASE)(titleOf('a thing'), …)` followed by two plain tests prints `first`, a text of the second body, and neither title. The readers of `main` and of round 2 print both.
- D16 — no test holds a curried call whose title is not a quoted text.

## Non-blocking findings

- A24 — a table that calls a returned function with a text, `it.each(tableOf(KIND)('wide'))('title'`, gives `wide` for the title. `main` read nothing there.

## Notes

- This is the third pattern the reviews have refused, each on a shape no tracked test has. The fix named in A23 is one line and keeps the premise of the commit. Should the gate read test titles with the parser the repository already installs (`oxc-parser`), which read 21,551 titles here with none of the three failures?
- A title under a tagged table, ``it.each`…`('adds $a to $b'``, is read by none of the three readers, and the parser finds none in the tracked tests. Is that form meant to be refused by the gate?
- The two questions the report of 0407 left open, on the blueprints of banana-rush and on `isClean` when a hook input has no `cwd`, are untouched by this revision.

## Verdict: FAIL
