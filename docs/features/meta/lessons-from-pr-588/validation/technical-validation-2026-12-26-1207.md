# Technical validation — Friction inventory of PR #588

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none by design)
- Branch: claude/lessons-from-pr-588
- Base: 707d8c71da9edd68c028c3615b34ad209842d9af
- Run at: 2026-12-26T12:11:06Z
- Round: 2
- Reviewed: 0839e97f018c3fd9f0fcb0b53c6d233cd347052b
- Touched workspaces: repository root (`scripts/`, `lint-rules/`, `.claude/`, `docs/`). The merge of `main` also brought files of @borso-app/pragma

Two findings block, both on code the fix round added. A create call made after a `cd` into a folder that is no checkout is refused by `feature-records` on a clean branch, and passes `open-pr` on a dirty one (A25). No test runs either check with such a folder (D25).

The four blocking findings of round 1 are fixed (R01 to R04). This round reads `git diff c64e9705201da48b6efff868221a44532c348f60..HEAD`, the `Reviewed:` line of `technical-validation-2026-12-26-1150.md`. The other rows stand in that report and are left out.

The fix commit `00e04516b` carries new scope: inventory rows 39 to 46, the frictions of PR #591, and a reworded row 30. Categories A and D are walked for each file round 1 never read. Rows 42, 44 and 45 are `merge into` or fixed by `d6369d61f`, which is on `origin/main`, and get no row.

`0839e97f0` merges `main` above the base (`git rev-list --merges` prints it). The feature's files are those of `00e04516b`. The `apps/pragma` files in the diff come from PR #591 and are not reviewed here. The `--changed` runs keep them.

0 use cases routed to /visual-validation; out of scope for this report. The diff changes no screen of this feature.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A20 | Row 30 | The unfinished-runs note answers `gh api …/check-runs` wherever the path sits among the arguments | scripts/hooks/checks/unfinished-checks-are-no-verdict.core.ts:4 | `const CHECK_RUNS_READ = /\bgh\s+api\s[^\|;&]*\/check-runs\b/u;`. Probed: `-H "Accept: x"` first, `--paginate` first, `--jq .` after and a `$(…)` in the path each give `context` | PASS |
| A21 | Row 30 | The check is named for what it holds | scripts/hooks/checks/unfinished-checks-are-no-verdict.core.ts:22-23, scripts/hooks/hook-events.ts:75 | `export const unfinishedChecksAreNoVerdict: Check = {` and `name: 'unfinished-checks-are-no-verdict',` | PASS |
| A22 | Row 30 | The knowledge entry gives its reads as `gh api`, and its trigger answers an empty list | docs/knowledge/a-conflicted-pull-request-gets-no-checks.md:5, :26, :41 | `- '"total_count":\s*0'`, `gh api repos/<owner>/<repo>/commits/<head sha>/check-runs   # {"total_count": 0, "check_runs": []}`, `gh api repos/<owner>/<repo>/pulls/<n> --jq .mergeable_state   # dirty`. No `mcp__github__` call is left in the file (grep) | PASS |
| A23 | Row 39 | The spec template has a text sketch name each glyph's icon and list each place a "wherever" reaches | .claude/skills/specification/template.md:40 | "A text sketch names the icon each of its glyphs stands for, by the name the application gives it, and lists each place a rule that says "wherever" reaches." | PASS |
| A24 | Row 40 | The hook looks for a framing skill after the session's last merge call | scripts/hooks/checks/agent-after-route.core.ts:8, :14-15 | `const MERGE_THAT_ENDED_A_TASK = /"command": ?"[^"]*\/pulls\/\d+\/merge\b/gu;` then `const taskStart = [...transcript.matchAll(MERGE_THAT_ENDED_A_TASK)].at(-1)?.index ?? 0;` and `FRAMING_SKILL_IN_TRANSCRIPT.test(transcript.slice(taskStart))` | PASS |
| A25 | Row 43 | Both checks run git in the directory the `cd` moved to, so a create call from a second worktree is judged by that worktree | scripts/hooks/pull-request-call.core.ts:336, :349; scripts/hooks/checks/gh-pr-create.core.ts:47-48; scripts/hooks/checks/api-change-needs-validation.core.ts:23 | `return read.kind === 'create' && directory !== start ? { ...read, directory } : read;` and `world.run('git', call.directory === undefined ? args : ['-C', call.directory, ...args]);`. Any `cd` moves git, a checkout or not. Two failing cases, measured with real git. (1) Session checkout clean, `origin/main` at `HEAD`: `cd <scratch folder outside any checkout> && gh api repos/o/r/pulls -f head=topic -f base=main -f title="fix(meta): a title" -f body="Adds a page."` gives `refuse` from `api-change-needs-validation`, "cannot find where HEAD left origin/main. Fetch the whole history of both", where the same call without the `cd` gives `pass`. (2) Session checkout with one untracked file: the same command gives `pass` from `gh-pr-create`, where without the `cd` it gives `refuse`, "opened a pull request over uncommitted changes". `git -C <that folder> status --porcelain` exits 128 with an empty stdout, and line 48 reads an empty stdout as a clean tree. `cd <folder that holds the body> && gh api …` is a shape the suite already supports (pull-request-call.core.test.ts, "reads a body path from the directory a cd earlier in the command moved to") | FAIL (blocking) |
| A26 | Row 41 | The check looks for the report anywhere on the `test_data:` line | scripts/hooks/checks/validation-runs-as-its-agent.core.ts:29-30 | `const line = String(/test_data:.*/u.exec(prompt));` and `holders.some((holder) => line.includes(holder))` | PASS |
| A27 | Row 46 | The command of `/route` carries `--coverage` | .claude/skills/route/SKILL.md:36 | "`pnpm --filter <app> exec vitest run --project core --changed <base> --coverage`, without `--project core` on a front-end-only app. The whole suites are CI's." | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A12 | `00e04516b` scripts/hooks/checks/unfinished-checks-are-no-verdict.core.ts:4. The round-1 case, `gh api -H "Accept: x" repos/o/r/commits/abc/check-runs` with a queued run, now gives `context` (probed) | PASS |
| R02 | D14 | `00e04516b` scripts/hooks/checks/unfinished-checks-are-no-verdict.core.test.ts:53, `it.each` "names them wherever the path sits among the arguments", three commands. Fails on `expect(contextOf(checksRead(page, command))).toContain('Still running: build.');` (:56) | PASS |
| R03 | D08 | `00e04516b` scripts/feature-pipeline-workflow.test.ts:215. Measured: with the recorder brief put back to "run step 6", the suite fails 1 of 28. With "First run step 6 of" deleted from the opening brief, it fails 1 of 28 | PASS |
| R04 | D03 | `00e04516b` scripts/feature-pipeline-workflow.test.ts:206. Measured: with the start brief put back to "exists with no outcome set", the suite fails 1 of 28 on `expect(prompt).toContain('runs/*/state.json exists and … exits 1, the run is not merged yet')` | PASS |
| R05 | B04, answered in the commit message: "The property it drops is the answer to an empty checks list, which the knowledge trigger now gives" | `00e04516b`. The claim holds. The entry's trigger is `"total_count":\s*0` (docs/knowledge/a-conflicted-pull-request-gets-no-checks.md:5), `isOutputTool` takes a Bash `PostToolUse` (scripts/hooks/checks/knowledge-triggers.core.ts:157), and `bash scripts/check-knowledge-triggers.sh` exits 0 | PASS |
| R06 | D02 | `00e04516b` scripts/feature-pipeline-workflow.test.ts:225. Measured: with the "Write no tracked file before the create call" sentence deleted, the suite fails 1 of 28 | PASS |
| R07 | B05 | `00e04516b` lint-rules/site-test-lists-sources-as-modules.js:12-13, :17. `import.meta.resolve` in a function is a `valid` case (test :16) and a quoted `'query'` key an `invalid` one (test :29) | PASS |
| R08 | B06 | `00e04516b` scripts/pr/publish-screenshots.sh:79-86, :98-102, :144. Tests at scripts/pr/publish-screenshots.test.ts:170, :185 and :251 hold the three cases of the row | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 17 .ts and .js files of 00e04516b>` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{\[]'` over the eight changed source files | Five hits, each prose in a string or a comment. No assertion and no `any` type | PASS |
| B03 | Standards checklist | read in full | `00e04516b` changes no file under `apps/` or `infra/`, and no `VOCABULARY.md` or `INVARIANTS.md`. No file to read against the `reviewer` bullets | PASS |
| B04 | The merge-call pattern matches a merge and nothing else | probe on `agentAfterRoute.run` | scripts/hooks/checks/agent-after-route.core.ts:8 matches any command that names `/pulls/<n>/merge`. A transcript of `/route` then `gh api repos/o/r/pulls/588/merge`, the GET that asks whether a pull request is merged, gives `refuse` on the next app edit. `/route` then `gh api -X PUT -H \"Accept: x\" repos/o/r/pulls/588/merge` gives `pass`, because `[^"]*` stops at the escaped quote. A merge call the API refused counts as well, since the pattern reads the call and not its result. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | The check-runs pattern reads the whole `gh api` call | probe on `unfinishedChecksAreNoVerdict.run` | scripts/hooks/checks/unfinished-checks-are-no-verdict.core.ts:4 stops at a `;` inside a quoted argument. `gh api -H 'Accept: a;b' repos/o/r/commits/abc/check-runs` with a queued run gives `pass`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B06 | Dantotsu front matter resolves after the rename | `pnpm exec tsx scripts/quality/check-dantotsu-front-matter.ts` | exit 0, "485 dantotsus carry a complete, resolvable front matter". The gate asks that a path was once in the repository (scripts/quality/dantotsu-schema.core.ts:186) | PASS |
| B07 | Knowledge entries carry a matchable trigger | `bash scripts/check-knowledge-triggers.sh` | exit 0, "195 knowledge entries, each with a trigger a hook can match" | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | repository root | `pnpm exec vitest run --changed c64e9705201da48b6efff868221a44532c348f60 --reporter=verbose` | 0. 13 files, 325 tests, among them `lint-rules/site-test-lists-sources-as-modules.test.js` (14), `scripts/feature-pipeline-workflow.test.ts` (28), `scripts/hooks/checks/agent-after-route.core.test.ts` (11), `api-change-needs-validation.core.test.ts` (17), `gh-pr-create.core.test.ts` (23), `unfinished-checks-are-no-verdict.core.test.ts` (9), `validation-runs-as-its-agent.core.test.ts` (25), `scripts/hooks/pull-request-call.core.test.ts` (77), `scripts/pr/publish-screenshots.test.ts` (14) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed c64e9705201da48b6efff868221a44532c348f60 --coverage --reporter=verbose` | 0. 25 files, 493 tests, selected by the files the merge of `main` brought, among them `site/src/screens-fit.test.tsx` (22) and `site/src/routes/setlists/setlist-spotify-export.test.tsx` (5) | PASS |
| C03 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | not run |
| C04 | every touched workspace | each `*.utils.ts` has a sibling `*.utils.test.ts` | The diff since the reviewed commit adds no `*.utils.ts` (`git diff --name-status`, read) | PASS |

## D. Test coverage of spec

The inventory has no *Use cases* section. The rows are the claims of category A, in its order.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D20 | A20: the note on a read whose path follows a flag, a second flag or a `cd` | `it.each([...])('names them wherever the path sits among the arguments: %s')` at scripts/hooks/checks/unfinished-checks-are-no-verdict.core.test.ts:53. Fails on `expect(contextOf(checksRead(page, command))).toContain('Still running: build.');` (:56) | PASS |
| D21 | A20: silence on a pipe that names the path, and on `gh apis` or `check-runsets` | `it('stays silent on another command, and on a read it cannot parse as a page of runs')`, same file. Fails on `expect(unfinishedChecksAreNoVerdict.run(checksRead(page, other), UNUSED_WORLD)).toBe(PASS);` (:91) | PASS |
| D22 | A24: an app change after a merge is asked to be framed again, and a framing skill after the merge passes | `it('asks again for what changes after the session merged a pull request, until a skill frames it')` at scripts/hooks/checks/agent-after-route.core.test.ts:96. Fails on `expect(run(routed + merged).kind).toBe('refuse');` (:101) and `expect(run(routed + merged + routed)).toBe(PASS);` | PASS |
| D23 | A25: the dirty-tree check reads the worktree the `cd` moved to | `it('refuses a create over uncommitted changes, such as a friction line a refusal just logged')` at scripts/hooks/checks/gh-pr-create.core.test.ts:185. Fails on `expect(readLines('cd /worktrees/sweep && gh pr create --body-file /work/body.md', dirty)).toEqual([]);` (:207-209), whose world is dirty for `git status --porcelain` alone | PASS |
| D24 | A25: the records check reads the worktree the `cd` moved to | `it('reads the branch in the worktree a cd moved the create call to')` at scripts/hooks/checks/api-change-needs-validation.core.test.ts:102. Fails on `expect(asked).toEqual([[...there, 'fetch', '-q', 'origin', 'main', 'topic'], …])` (:119). Also `['git', '-C', '/worktrees/sweep', 'status']` at scripts/hooks/pull-request-call.core.test.ts:453 | PASS |
| D25 | A25: a `cd` into a folder that is no checkout | (none found). Every case moves to `/worktrees/sweep` or `/work/pr` under a fake `run` that answers status 0. The failing cases are A25's | FAIL (blocking) |
| D26 | A26: the report's path with a comma, a backtick or a list marker around it passes, and a path on another line does not | `for (const written of [...])` at scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts:248. Fails on `expect(validationRunsAsItsAgent.run(named, world)).toBe(PASS);` and `expect(validationRunsAsItsAgent.run(elsewhere, world).kind).toBe('refuse');` (:257) | PASS |

A21, A22, A23 and A27 are a name, a knowledge entry and two skills' text. They have no behaviour to test.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --name-status c64e9705201da48b6efff868221a44532c348f60..HEAD` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. `run_folder` at scripts/pr/publish-screenshots.sh:79 is a variable of one script run. `MERGE_THAT_ENDED_A_TASK` at scripts/hooks/checks/agent-after-route.core.ts:8 carries the `g` flag and is read through `matchAll` only, which copies the pattern and keeps no `lastIndex` between hook calls | PASS |

## Blocking findings

- A25 — `cd <folder outside any checkout> && gh api repos/o/r/pulls …` is refused by `feature-records` on a clean branch, and passes `open-pr` over an uncommitted change, because git now runs wherever any `cd` moved.
- D25 — no test runs either check after a `cd` into a folder that is no checkout, which is how A25 passed its suite.

## Non-blocking findings

- B04 — the merge-call pattern counts `gh api repos/o/r/pulls/588/merge` read as a GET, and misses a merge whose command holds a quote before the path.
- B05 — `gh api -H 'Accept: a;b' repos/o/r/commits/abc/check-runs` gets no unfinished-runs note.

## Notes

- Does a session that merges one pull request while another task is still open need `/route` again for that open task? `expect(run(routed + merged).kind).toBe('refuse')` pins it as intended. The check also passes when the branch adds a `spec.md` (agent-after-route.core.ts:33), so only a change with no spec meets the refusal.
- Three dantotsus still name `scripts/hooks/checks/empty-checks-means-conflict.core.ts` as their eradication path (`grep -rn empty-checks-means-conflict docs/dantotsus`). The gate passes them because the path was once in the repository (B06). Should they follow the rename?
- The probes ran from this run's work folder against the worktree's files. `.claude/workflows/feature-pipeline.js` was mutated four times and restored each time (`cmp` against the backup, identical). `git status --short` printed nothing before the friction line and this report.

## Verdict: FAIL
