# Technical validation — Friction inventory of PR #609

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-609
- Base: 8ea69dfb25f0281bd066d24999281426c92376c6
- Run at: 2026-12-27T04:10:56Z
- Round: 2
- Reviewed: cff02264ba10e729390f3a2fdbc7d6d34b395cef
- Touched workspaces: root tooling (`scripts/`), `.claude/agents/`, `docs/`

The previous report is `technical-validation-2026-12-27-0357.md`, round 1, FAIL, reviewed at `18d1223725306af2cde94654a0cbe55b071b70d1`. This round reads only `git diff 18d122372..HEAD`, one commit, `cff02264b`. The other rows stand in that report and are left out. The commit carries no new scope, so categories A and D hold only rows on the lines the fix rewrote. Its message dismisses D07, which gets a row. D08, non-blocking, was fixed and needs none. 0 use cases routed to /visual-validation; out of scope for this report. Probes and logs are in the validator's work folder, and `git status --porcelain` prints nothing.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A19 | Rows 03 and 04, dantotsu the-test-a-held-by-line-could-not-name | The gate reads a title under a computed table | scripts/check-vocabulary-paths.sh:33 | `(it\|test)\.(each\|skipIf\|runIf)\([^;{]*\))\(`. The fix of A04 forbids `{` in the table, so a table that holds a brace is not read. Failing case, played on the reader of HEAD over the 2,458 tracked test files: `it.each(CREATE_KEYWORDS.flatMap((keyword) => IDEMPOTENT_CLAUSES.map((clause) => \`${keyword}${clause} "x" (id TEXT)\`)))('leaves %s alone'` at infra/cdk/src/internal/migration-runner/statement-rewrites.utils.test.ts:264-268 → no title printed, where the reader of round 1 printed `leaves %s alone`. A `Held by` line naming that test is refused with « holds an invariant with a test … does not have », the wall of the dantotsu. Three more tracked tests lose their title the same way: apps/borsouvertures/site/src/opponent/deck-game-machine.utils.test.ts:289, apps/pragma/site/src/refused-forms.test.tsx:164, apps/pragma/site/src/components/molecules/latest-text-save.hook.test.tsx:80. No `Held by` line names one today, and the reader of the base read none of the four. The dantotsu says the gate « says so at the commit », and the message it prints says the file does not have the test. Introduced: this branch (the fix commit); Fix size: one function, a table read by matching its parentheses | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `cff02264b` scripts/hooks/checks/no-discarding-reset.core.ts:96, `world.run('git', ['-C', folder, ...gitOptions, ...TRACKED_CHANGES, ...paths])`, with `input.cwd` passed at :111. Live hook on a scratch repository `R` inside a clean outer one, Bash folder `R/sub`, `R/sub/a.ts` changed: `git -C .. reset --hard` → refused (exit 2). On the clean tree it passes | PASS |
| R02 | A02 | Same line. Live hook, same folder and change: `git checkout -- a.ts` → refused, `git restore a.ts` → refused, `git checkout .` → refused. From `R`, `git checkout -- a.ts` passes, `R/a.ts` being unchanged, and `git -C sub checkout -- a.ts` is refused | PASS |
| R03 | A04 | `cff02264b` scripts/check-vocabulary-paths.sh:33, `\([^;{]*\)`. The input of round 1 now prints `refuses a thing named %s`. The claim of the row, a title the reader of the base read is still read, stays false for a test whose body has no brace. Failing case, played on both readers: `it.each(CASES)('reads a thing named %s', (one) => expect(curry(one)('y')).toBe(1));` → HEAD prints the title `y`, the base prints `reads a thing named %s`. The same with `async (one) => expect(await read(one)('z')).toBe(1)` prints `z`. A `Held by` line naming that test is refused and one naming `y` is accepted. No tracked test has that shape today. Fix size: the same change as A19 | FAIL (blocking) |
| R04 | A14 | `cff02264b` .claude/agents/technical-validator.md:120, `by a primary key or a unique index the write claims` and `A unique index holds it too, the claim being onConflictDoNothing on its columns, since the deploy waits for the index's build, as docs/standards/11-database.md says.` Standard 11 says it at docs/standards/11-database.md:145-152. docs/standards/04-backend-architecture.md:344 now names the unique index too | PASS |
| R05 | D03 | `cff02264b` `it('refuses a discard sent from a subfolder of a real repository whose file there changed')` at scripts/hooks/checks/no-discarding-reset.core.test.ts:192; `expect(send('git checkout -- a.ts')).toBe('refuse');` and `expect(send('git -C .. reset --hard')).toBe('refuse');` at :216-217. Red probe: `'-C', folder,` removed from line 96 → that test and `reads the tree from the folder the command runs in` (:137) turn red, 8 failed. File restored | PASS |
| R06 | D05 | `cff02264b` scripts/check-vocabulary-paths.test.ts:348, the fixture `it.each(CASES)('refuses a thing curried in %s', (one) => {\n expect(curry(one)('a text of the body')).toBe(1);`; `expect(withTitle('refuses a thing curried in %s')).toBe(0);` and `expect(withTitle('a text of the body')).toBe(1);` at :363-364. The reader of round 1 prints `a text of the body` for that fixture, so both lines fail on it | PASS |
| R07 | D07, dismissed: « screens.ts:42 drives a browser through agent-browser, and this sweep ran it on a page of each kind, which a unit test of a sentence would not replace » | scripts/browser/screens.ts:42, `JSON.parse(browse('eval', PAGE_FIT))`, `browse` being `execFileSync('agent-browser', …)` at :24-25. The commit rewrote that line, so it was run again here on two static pages: `375x553 the page does not scroll` on a page that fits, `375x553 moves 2647 px, all through one list` on a list of 80 rows, the window `"1000x600"` before and after on both. The second line matches the trigger `'moves \d+ px, all through one list'` at docs/knowledge/a-list-that-scrolls-alone-in-a-page-that-does-not.md:7. The reason holds | PASS |

## B. Code cleanliness

No file under `apps/` or `infra/` changed in this round, and no `VOCABULARY.md` or `INVARIANTS.md`, so the standards checklist has no file to read.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B06 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of ` as ` over the five `.ts` files of the fix | no code line printed, only the usage text of screens.ts:19 | PASS |
| B07 | `bash scripts/check-vocabulary-paths.sh` | run on HEAD | exit 0, « every Held by names a test that exists » | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C06 | root tooling | `scripts/pre-push-passed.sh 18d1223725306af2cde94654a0cbe55b071b70d1` printed `knip oxlint commitlint tooling`, so the `tooling` gate passed on this commit over this range | 0 | PASS |
| C07 | root tooling, the fix's own files, run for the probes | `pnpm exec vitest run scripts/check-vocabulary-paths.test.ts scripts/hooks/checks/no-discarding-reset.core.test.ts scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose` — 3 files, 102 tests | 0 | PASS |
| C08 | @borso-app/pragma | not run: the fix changes no file of the application | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D10 | Rows 03 and 04: a title read before is still read when the body of the test is one expression that calls a returned function with a text | (none found). The fixture of scripts/check-vocabulary-paths.test.ts:348 has a body in braces, so the test is green on the input of R03. The missing test is that input | FAIL (blocking) |
| D11 | Rows 03 and 04: a title under a computed table that holds a brace | (none found). The tables of the fixtures at :343-348 hold none. The missing test is the input of A19 | FAIL (blocking) |
| D12 | Row 01: the hook reads no tree for a command that is already saved or holds a second step | `it('reads no tree for a command that is already saved or holds a second step')` at scripts/hooks/checks/no-discarding-reset.core.test.ts:151; `expect(run).not.toHaveBeenCalled();` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the fix write to a database or keep state? | `git diff 18d122372..HEAD --name-only` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/` | PASS |

## Blocking findings

- R03 — the title reader takes `y` for the title of `it.each(CASES)('reads a thing named %s', (one) => expect(curry(one)('y')).toBe(1));`, a title the reader of the base read. The fix stops at a brace, and this body has none.
- A19 — the fix no longer reads a title under a table that holds a brace. Four tracked tests lose the title the reader of round 1 gave them, the first at infra/cdk/src/internal/migration-runner/statement-rewrites.utils.test.ts:264.
- D10 — no test holds a title whose test body is one expression.
- D11 — no test holds a title under a table with a brace.

R03 and A19 pull against each other while the table is read by a pattern. Reading it by matching its parentheses answers both.

## Non-blocking findings

- none

## Notes

- The three notes of round 1 on `04-backend-architecture.md:343`, the unused read of `no-discarding-reset.core.ts` and the words « does not scroll » are answered by this commit. The two on the blueprints of banana-rush and on the trigger of `an-insert-cancelled-on-a-conflict-returns-no-row` stand as questions.
- `isClean` defaults `folder` to `.`, the top of the caller's checkout, when a hook input has no `cwd`. Does Claude Code ever send a Bash call without one?

## Verdict: FAIL
