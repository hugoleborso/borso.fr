# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 58dec01fcf8205155ccf5836c61ff30b431e70f3
- Run at: 2026-12-29T21:42:39Z
- Round: 2
- Reviewed: 73d221e32fc58bd37da9c715f8e670b765397039
- Touched workspaces: root tooling (`scripts/`, `.husky/`, `.github/`, `stryker.wiring.config.js`), `docs/standards/`, @borso-app/borsouvertures (test configuration)

0 use cases routed to /visual-validation; out of scope for this report.

The diff read is `d451e57b88d8ae164bdd5908bdc351b6c9e5cd80..HEAD`, the last report's `Reviewed:` line to now. No commit message dismisses a finding. The rows of the earlier reports that did not fail stand there and are left out. The fix commits carry new scope: the inventory gained rows 06 to 11 and behaviours 7 to 9, the hooks now follow a `cd`, and the mutation run of borsouvertures changed. Those are walked under A and D. The changes to last-loop-lepin, pragma, mois-des-darons, talos and `packages/shared` are outside the workspaces the brief names and were not reviewed. Rows 08, 09 and 10 are checked only for the documents they name.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, a new `scripts/check-*.sh` fails nothing | `93386ab81` scripts/gates/planted-defects.test.ts:596-602, `expect(shellGates).toStrictEqual([]);`. Run: with a `scripts/check-probe.sh` added, that test fails, exit 1. The inventory now names the right test file | PASS |
| R02 | D01, no test for behaviour 1 | Same test. Run: a copied `scripts/gates/probe.gate.ts` with no planted defect also fails « has a planted defect for every gate » at :590, exit 1 | PASS |
| R03 | D06, no test holds « one cut at a time » | `93386ab81` moved the option to `listRunOptions` (scripts/wiring-plan.core.ts:42) and tests that function alone. **Failing case, run:** `...listRunOptions(run), ` deleted from the command at scripts/wiring-survivors.ts:96, and the 139 tests of the five wiring test files still pass. Two cuts of one API file then share a database, and nothing says so. The fake Stryker of scripts/wiring-survivors.test.ts:12 prints its `--mutate` argument and not `--concurrency`, and its API case stops before Stryker starts | FAIL (blocking) |
| R04 | D08, no test holds « fails twice » | `93386ab81` scripts/wiring-survivors.test.ts:261-269, `expect.objectContaining({ retry: 1 })` on every suite. Run: with `retry: 1` removed at vitest.wiring.config.js:10, that test fails, exit 1 | PASS |

## A. Correctness vs spec

New or changed claims only.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 03 | The hooks name an action, and one hook says which do nothing. This was the non-blocking A04 of the last report | scripts/hooks/checks/hook-names-are-offered.core.ts:25-34 | `.filter((action) => !isOffered(action, offered))`. The row now names its dantotsu, and its false sentence is gone | PASS |
| A02 | Rows 06 to 10 | Each names its dantotsu, and 08 to 10 their spec | docs/dantotsus/, docs/features/ | The seven dantotsus and the three spec folders exist. `check-dantotsu-front-matter.ts` accepts the 525 entries and `check-doc-links.ts` passes | PASS |
| A03 | Row 11 | The setting of `main` is in the operator backlog | docs/operator-backlog/main-ruleset-requires-ci-and-an-up-to-date-branch.md | The file exists | PASS |
| A04 | Behaviour 4, case 1 | A file in no tested workspace is named as not graded | scripts/wiring-plan.core.ts:39 | `return findWorkspace(path) === undefined ? 'in no workspace with tests' : null;` | PASS |
| A05 | Behaviour 7 | A gate that finds nothing to judge is refused unless it says why | scripts/gates/runner.core.ts:155, 181 | `if (mayBeEmpty === undefined) return refuseToAnswer(gate, NOTHING_RECOGNISED);` and `notJudged === read.length && gate.mayJudgeNone === undefined`. On the whole tree the 24 gates `run.ts` judges pass, exit 0, and `--since origin/main` passes the two others | PASS |
| A06 | Behaviour 7 | A gate that cannot read what it judges is refused | scripts/gates/no-media-in-docs.gate.ts:15; dated-records-are-append-only.gate.ts:18 | `return declareUnreadable('no one said whether this format is text or media. Name it in this gate')`. Every extension and every feature folder found under `docs/` today is known to these two gates | PASS |
| A07 | Behaviour 8 | A `passes` row opens the entry, and a `refused` row names a mechanism that exists | scripts/quality/dantotsu-ways.core.ts:67 | `if (ways.some(({ result }) => result !== REFUSED)) return OPEN_LEVEL;`, and `checkRefusedWay` answers « is refused by …, which is missing or empty » | PASS |
| A08 | Behaviour 9 | Refused at the commit and in CI | .husky/pre-commit:269; .github/workflows/ci.yml:136 | `queue_node_check repeated-modules '^A apps/.*\.(ts\|tsx\|js\|jsx)$'`, over a list built with `--no-renames`, and the same script with `--added-since=origin/<base>` | PASS |
| A09 | Behaviour 9 | « A file added to an application and identical to one of another application is refused » | scripts/quality/repeated-module.core.ts:13, 25-28 | The sentence is wider than the code. **Failing case:** a copied `drizzle.config.ts` at the root of an application, a copied stylesheet, or a copied table of data that imports from its application is accepted. The dantotsu `eight-copies-of-one-logging-module` lists the first and the third as `passes`. The sentence should say which files | FAIL (non-blocking) |
| A10 | Commit `02c5a0dbc`, no row in the inventory | Hooks judge a command in the checkout its `cd` reaches. The dantotsu `the-cd-the-hooks-did-not-follow` says a folder the parser cannot read leaves the check on « the folder the call starts in » | scripts/hooks/checks/merge-strands-no-work.core.ts:25-26; scripts/hooks/shell-command.core.ts:96-99 | **Failing case, run** on a repository with one uncommitted change: `gh pr merge 412` is refused, and `cd ~/borso.fr && gh pr merge 412` and `cd /tmp && gh pr merge 412` both pass. The parser reads `~/borso.fr` as `<start>/~/borso.fr`, git finds no repository there, and `if (root === null) return PASS;` lets the merge go. Before this commit the hook read `input.cwd` whatever the `cd`, so both were refused. The uncommitted work this hook protects is lost with the container. The other checks go through `readGitIn`, which falls back to the start folder. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A11 | Commit `5d41383c7`, row 07 | Pure files of borsouvertures are graded with their own tests | apps/borsouvertures/vitest.mutation.config.ts:23-29 | `'site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}'`. The commit names the property it drops. The 203 test files that remain pass under this configuration, exit 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | files in scope | In the workspaces of the brief, the diff changes no source file under `apps/` or `infra/`, only a test and a test configuration, and no `VOCABULARY.md` or `INVARIANTS.md` | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | search of the changed `scripts/` sources | No hit | PASS |
| B03 | Lint, types, unused code | `pnpm exec oxlint scripts stryker.wiring.config.js apps/borsouvertures packages/shared`, `pnpm run typecheck:tooling`, `pnpm exec knip` | exit 0, 0, 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed d451e57b88d8ae164bdd5908bdc351b6c9e5cd80 --reporter=verbose`: 51 files, 1345 tests. `scripts/pre-push-passed.sh` also prints `tooling` for this range | 0 | PASS |
| C02 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed d451e57b88d8ae164bdd5908bdc351b6c9e5cd80 --coverage --reporter=verbose`: `explorer.core.test.ts`, 17 tests. Pre-push also prints `tests-borsouvertures` | 0 | PASS |
| C03 | @borso-app/borsouvertures | e2e | - | not run: no `api/` or `domain/` file changed |
| C04 | root tooling | `check-settings.ts`, `check-repeated-modules.ts --added-since=origin/main`, `check-dantotsu-front-matter.ts`, `scripts/docs/check-doc-links.ts`, `scripts/gates/run.ts` on the tree and with `--since origin/main` | 0 | PASS |

## D. Test coverage of spec

New or changed claims only.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4, case 1. A file in no tested workspace | `it.each(…)('names %s as not graded, because it is %s')`, rows at scripts/wiring-plan.core.test.ts:65-67; `toEqual({ runs: [], ungraded: [{ path, reason }] })` | PASS |
| D02 | 6. A hook whose tools are absent is named at the end of a turn | `it('tells the agent once a session and records every blind hook')` at scripts/hooks/checks/hook-names-are-offered.core.test.ts:167; `expect(end(transcript)).toEqual({ kind: 'block', reason: describeBlindChecks(blind), blind })` | PASS |
| D03 | 7. Finds nothing to judge | `it('is refused, and says what to repair')` at scripts/gates/runner.core.test.ts:51, and `it('refuses the gate when it judges none of the whole tree')` at :124; `expect(report.refused).toBe(1)` | PASS |
| D04 | 7. Unless it says why | :77 `it('passes with its written reason, and prints it')` and :137 `it('passes when the gate says why it may judge none, …')`, `toMatchObject({ refused: 0, notJudged: 3 })` | PASS |
| D05 | 7. Cannot read what it judges | :89 `it('is refused with the reason, and never counts below zero')` and :174 `it('takes a judge that crashes for a subject nobody read')`; `'a recording in a format no one named'` in scripts/gates/planted-defects.test.ts | PASS |
| D06 | 8. A `passes` row opens the entry | `it('is open when one way passes, whatever the kind or the level typed by hand')` at scripts/quality/dantotsu-ways.core.test.ts:98; `.toBe('open')` for a new and an older entry | PASS |
| D07 | 8. A `refused` row names a mechanism that exists | `it('refuses a mechanism deleted, emptied or named by half its path, in an entry of any date')` at :193; `toEqual(problems)` | PASS |
| D08 | 9. Refused at the commit | `it('refuses a staged file copied from another application, and names it')` at scripts/quality/check-repeated-modules.test.ts:50; `expect(status).toBe(1)` | PASS |
| D09 | 9. Refused in CI | `it('refuses a committed copy when the pull request names its base')` at :60; `expect(check('--added-since=main').status).toBe(1)`. The copy beside a deleted look-alike is held at :69 in both forms | PASS |
| D10 | 4. The list a loop reads becomes empty, a cut the standard and the dantotsu announce and the inventory does not | (none found) **Failing case, run:** with the `list` entry deleted at stryker.wiring.config.js:60, the wiring tests all pass. The cut works today, seen in a live run on a planted `for … of`. The screen of scripts/wiring-survivors.test.ts holds no loop | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The reviewed files write to no database and keep no server state | They are command-line tools, hooks, CI steps, test configuration and documents. The one new module-level map, `textsBySource` in scripts/quality/dantotsu-ways.core.ts, is a cache keyed by the text it was computed from, in one short process | PASS |

## Blocking findings

- R03 — deleting the « one at a time » option from the Stryker command of `scripts/wiring-survivors.ts` still leaves every test green.
- A10 — `cd ~/… && gh pr merge` and `cd /tmp && gh pr merge` no longer refuse a merge over uncommitted work, which the hook refused before this branch.

## Non-blocking findings

- A09 — behaviour 9 says any identical file is refused, and root configurations, stylesheets and tables that import from their application are not.
- D10 — no test holds the cut that empties the list a loop reads.

## Notes

- The inventory is incomplete against the diff. It has no row for `the-cd-the-hooks-did-not-follow`, and behaviour 4 does not say that each changed line no cut removes is printed, nor that those lines leave the exit code at 0. A live run printed `switch (item) {` and `default:` this way.
- `scripts/wiring-survivors.sh` says in its header that it exits 1 when a cut « could not be graded ». A line no cut removes is another case and exits 0. Would one sentence there avoid the confusion?
- The parser also carries a `cd` out of a pipe, a background command and a process substitution, as in `cd /wt | cat; gh pr create`, where the shell does not move. No session was seen writing this. Should those nodes join `RUNS_IN_ITS_OWN_SHELL`?
- Mutation was not run, because the session and CI run it. The borsouvertures mutation configuration was only run as a plain test suite.
- The counts of rows 06, 07, 09 and 10 were not measured again.

## Verdict: FAIL
