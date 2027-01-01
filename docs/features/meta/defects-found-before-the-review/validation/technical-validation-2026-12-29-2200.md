# Technical validation — Defects found before the review

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/quirky-darwin-wbesov
- Base: 73d221e32fc58bd37da9c715f8e670b765397039
- Run at: 2026-12-29T21:55:31Z
- Round: 1
- Reviewed: d59f973851bea605a4ad6d3605e23f22aeb0392e
- Touched workspaces: root tooling (`scripts/`)

0 use cases routed to /visual-validation; out of scope for this report.

The previous report is a round 2 that failed, so this is a round 1 on the revision made since. The diff read is `73d221e32fc58bd37da9c715f8e670b765397039...HEAD`, two commits. The other rows of the inventory stand in the earlier reports and are left out. No commit message dismisses a finding. Commit `0258216d4`, on last-loop-lepin and talos, belongs to `../../sends-that-carry-their-subject/` and is outside the workspace the brief names. It was not reviewed here.

## Findings of the previous report

| # | Earlier row | Fixed by | Verdict |
|---|---|---|---|
| R01 | R03, no test holds « one cut at a time » in the command | `d59f97385` scripts/wiring-plan.core.ts:43-47 now composes the whole command, `return ['exec', 'stryker', 'run', config, ...oneCutAtATime, '--mutate', mutate];`. Run: with `...oneCutAtATime` deleted there, scripts/wiring-plan.core.test.ts fails, exit 1 | PASS |
| R02 | A10, a merge over uncommitted work passes after `cd ~/…` or `cd /tmp` | `d59f97385` scripts/hooks/checks/merge-strands-no-work.core.ts:42. Run with the real `hook.ts`, on a repository with one uncommitted change: `gh pr merge 412` alone, and after `cd ~/borso.fr`, `cd /tmp`, `cd <clean worktree>` and `cd $HOME/x`, is refused each time, exit 2, and names `M a`. With the change removed, `cd /tmp && gh pr merge 412` is not refused by this rule | PASS |

## A. Correctness vs spec

New or changed claims only.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 12 | Six hooks judged the wrong folder. The row names its dantotsu | scripts/hooks/checks/ | `readGitIn` or `listCheckoutsWorkedIn` in gh-pr-create, api-change-needs-validation, merge-deploys-prod, agent-after-route and knowledge-triggers, and `located.directory` in merge-strands-no-work. `docs/dantotsus/the-cd-the-hooks-did-not-follow.md` exists | PASS |
| A02 | Behaviour 3 | Each list a loop reads is cut | stryker.wiring.config.js, `kind: 'list'` | `{ kind: 'list', isCut: (path) => path.isExpression(), cut: () => [types.arrayExpression()] }` | PASS |
| A03 | Behaviour 4, last case | A line no cut removes is printed, and the exit code stays the same | scripts/wiring-survivors.ts, last lines | `for (const line of uncutLines) console.log(line);` then `process.exitCode = results.every(({ isPassing }) => isPassing) ? 0 : 1;` | PASS |
| A04 | Behaviour 9 | A copied file with a function, a class or a table of values is refused | scripts/quality/repeated-module.core.ts:25-28 | `if (DECLARES_BEHAVIOUR.test(text)) return true;`. A table that imports from a package is now refused too, as `i18next` in the new test | PASS |
| A05 | Behaviour 9, case | A configuration at the root of an application, or a stylesheet, is accepted | scripts/quality/repeated-module.core.ts:12-13 | `/^apps\/[^/]+\/[^/]+\//u`, and an index pattern that ends in `ts\|tsx\|js\|jsx` | PASS |
| A06 | Behaviour 9, case | « a table that imports from its application. It is accepted » | scripts/quality/repeated-module.core.ts:16 | `/(?:^import\|\bfrom) ['"](?:\.\|@domain\/)/mu` knows `.` and `@domain/` alone. The applications also import their own files through `@site/`, `@api/` and `@/` (`paths` in `apps/*/tsconfig.json`). **Failing case, run with the real gate in a test repository:** `apps/borsouvertures/site/src/training/openings/opening-recognition.utils.ts`, a table whose only import is `from '@/training/training-card.types'`, copied to the same path in archipel and staged. It is refused, exit 1, with « Move it to packages/shared », where that import does not resolve. With the pattern before this revision, `/^import /mu`, the same copy passes, exit 0. A table that imports from `@site/` or `@api/` is refused the same way. Introduced: this branch. Fix size: one line | FAIL (blocking) |
| A07 | Behaviour 10 | A hook judges a command in the checkout its `cd` reaches | scripts/hooks/shell-command.core.ts:96-101 | `return isReadable ? posix.resolve(from, target.value) : from;` | PASS |
| A08 | Behaviour 10 | A move it cannot read « leaves it on the folder the call starts in » | scripts/hooks/shell-command.core.ts:101 | The code stays on the folder reached so far. **Failing case, run:** from `/start`, `cd /wt && cd ~/x && pwd` is placed in `/wt`, and the sentence says `/start`. The test « knows the folder each command runs in » already expects the code's answer, so the sentence is what to correct. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| A09 | Behaviour 10, case | A merge is judged on the checkout the call starts in too | scripts/hooks/checks/merge-strands-no-work.core.ts:42 | `const folders = [selectStartDirectory(input, world), located.directory];` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | files in scope | In the workspace of the brief, the revision changes no source file under `apps/` or `infra/`, and no `VOCABULARY.md` or `INVARIANTS.md` | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the five changed sources of `scripts/` | Two hits, both English prose | PASS |
| B03 | Lint, types, unused code | `pnpm exec oxlint scripts`, `pnpm run typecheck:tooling` | exit 0, 0. `scripts/pre-push-passed.sh` prints `knip` and `oxlint` for this range | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `pnpm exec vitest run --changed 73d221e32fc58bd37da9c715f8e670b765397039 --reporter=verbose`: 26 files, 731 tests, `merge-strands-no-work`, `shell-command`, `repeated-module`, `wiring-plan` and `wiring-survivors` among the changed ones. `scripts/pre-push-passed.sh` also prints `tooling` | 0 | PASS |
| C02 | root tooling | `check-repeated-modules.ts --added-since=origin/main`, `check-dantotsu-front-matter.ts`, `check-doc-links.ts`, `scripts/gates/run.ts` | 0 | PASS |

## D. Test coverage of spec

New or changed claims only. Each « Run » deleted or changed the named code, ran the tests, and put it back.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. Each list a loop reads. It was the non-blocking D10 | `it('cuts each wire on a changed line, and leaves the others')`, scripts/wiring-survivors.test.ts, `'16 []'`. Run: without the `list` entry it fails | PASS |
| D02 | 3, case 1. One cut at a time | `it('cuts one line at a time where the cuts share a database, and nowhere else')` at scripts/wiring-plan.core.test.ts:5, `toBe('exec stryker run wiring.js --concurrency 1 --mutate api/a.ts,api/b.ts')` | PASS |
| D03 | 4, last case. The line is printed, and the exit code stays the same | `it('names each changed line no cut removes, beside the lines it graded')` in scripts/wiring-survivors.test.ts, `expect(run().status).toBe(0)` and `` `${PAGE}:2  switch (a) {` ``. Run: with the exit code made to depend on those lines, it fails | PASS |
| D04 | 9. A function, a class or a table of values is refused | `it.each(…)('%s the repeated file %j')` in scripts/quality/repeated-module.core.test.ts, `toHaveLength(count)` with 1 for `class Log {}`, a function, a table, and a table that imports from `i18next` | PASS |
| D05 | 9, case. A configuration at the root | `it('passes a file added outside the folders of an application, where a tool wants its own')` in the same file, `toEqual([])` | PASS |
| D06 | 9, case. A stylesheet | `it('reads the content id of each source file of the index, and leaves the other files out')` in the same file. It holds the rule by the extension, with `index.html` and `notes.ts.md` left out | PASS |
| D07 | 9, case. A table that imports from its application | The same `it.each` has a row for `'../a'` and one for `'@domain/a.core'`, and none for `@site/`, `@api/` or `@/`. A row for those three would fail today, see A06 | FAIL (blocking) |
| D08 | 10. The checkout its `cd` reaches, in each of the six hooks | gh-pr-create.core.test.ts:195, api-change-needs-validation.core.test.ts:161, merge-deploys-prod.core.test.ts:210, agent-after-route.core.test.ts:64, knowledge-triggers.core.test.ts:416, merge-strands-no-work.core.test.ts:130, whose assertion is `expect(mergeStrandsNoWork.run(merge, world).kind).toBe('refuse')`. Run: with each hook put back on the start folder, one test fails each time | PASS |
| D09 | 10. A move it cannot read, as `cd ~/x` | `it.each(…)('stays where it was after a move in %s')` in scripts/hooks/shell-command.core.test.ts, `toMatchObject({ name: 'pwd', directory: '/start' })`. Run: it fails without the `~` test, and without each of the pipe, background and process substitution rules | PASS |
| D10 | 10, case. The start checkout of a merge | `it.each(['/clean', '/tmp', '~/borso.fr', '$HOME/borso.fr'])('refuses a merge launched after cd %s, …')` at merge-strands-no-work.core.test.ts:145, whose expected lines name `M a.ts`. Run: without the start folder it fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The reviewed files write to no database and keep no server state | They are command-line tools, hooks and documents. `grep -nE '^let \|new (Map\|Set)'` on them finds constants and values local to one call | PASS |

## Blocking findings

- A06 — a copied table that imports from its own application through `@site/`, `@api/` or `@/` is refused, where behaviour 9 accepts it. The revision introduced it.
- D07 — the same defect seen from the tests: no row holds those three prefixes.

## Non-blocking findings

- A08 — behaviour 10 says an unreadable move leaves the hook on the folder the call starts in, and it stays on the last folder reached.

## Notes

- `export default { a: 1 }`, `const W = { a: 1 }; export { W };` and a copied `enum` are tables of values the gate accepts, seen by calling `listRepeatedModules`. No such copied table was looked for in the applications. Should behaviour 9 say « a table exported with `export const` »?
- Inside one pipe the parser still shares the folder, so `cd /wt | pwd` puts `pwd` in `/wt`. After `! cd /wt` or `time cd /wt` it no longer follows the move, though the shell does. No session was seen writing either. Is that worth a line in the table of ways of the dantotsu?
- `../../one-logging-for-every-application/spec/spec.md`, behaviour 7, now carries the same exception for a table that imports from its application, so A06 breaks it too.
- Mutation was not run, because the session and CI run it.

## Verdict: FAIL
