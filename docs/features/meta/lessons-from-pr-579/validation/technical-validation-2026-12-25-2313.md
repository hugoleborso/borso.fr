# Technical validation — Friction inventory of PRs #579 and #586

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-579
- Base: d41fa16c948cbb875ef1d0e4f34a0146de742de1
- Run at: 2026-12-25T23:28:25Z
- Round: 1
- Reviewed: 7c0bd589d9546f6f96c278e1d4fd0e21665010c6
- Touched workspaces: repository root (`scripts/`, `.claude/workflows`), the nine applications under `apps/` (their `vitest.config.ts`)

Two blocking defects. The migration trigger never fires in a checkout under `.claude/worktrees/`, and it takes away the trigger borsouvertures had there. `dev-server.sh start` can print the URL of the server it has just stopped. 0 use cases routed to /visual-validation. Category A takes the `fixed:`, `dantotsu:` and `knowledge:` decisions made in this sweep. Rows marked no-op, already covered, or fixed in #579 or #586 have no code here.

"The worktree" below is this validator's checkout, under `/home/user/borso.fr/.claude/worktrees/`. "The clone" is a clone of the same commit at a path with no dot folder.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 01 | A changed migration reruns the core tests of its app | scripts/vitest-coverage-gate.ts:16-19 | `'**/database/migrations/*.sql'`. Failing case: in the worktree, add one blank line to `apps/mois-des-darons/api/src/database/migrations/0006_boards.sql`, then `vitest list --project core --filesOnly --changed HEAD`. It selects 0 files, so `cdk/test/stack.test.ts` does not run, which is the defect of row 01. The same edit in the clone selects 225. Vitest matches the absolute path with picomatch, whose `**` skips a folder starting with a dot (measured with the installed picomatch: true under `/home/user/borso.fr/`, false under `/home/user/borso.fr/.claude/worktrees/agent-1/`, true there once the pattern starts with the absolute root). The slices of `/feature-pipeline` run `--changed` in such worktrees | FAIL (blocking) |
| A02 | 01 | One shared list replaces the copies and loses nothing | apps/borsouvertures/vitest.config.ts:24 | `[...FILES_THAT_RERUN_EVERY_TEST, …]` replaces `` `${fromHere('./')}{vitest,vite}.config.*` ``, anchored on the absolute path. Failing case: in the worktree, add a comment to `apps/borsouvertures/vitest.config.ts`. This branch selects 0 core files, the config of `main` selects 241. a51af451e anchored it for this reason, after row A08 of the technical report of PR #557 | FAIL (blocking) |
| A03 | 02 | A tap lands where the target shows, and is refused when it shows nowhere | scripts/browser/touch-tap.ts:73-80, 91-103 | `.find(({ x, y }) => target.contains(document.elementFromPoint(x, y))) ?? null`. Run on a page of my own: a button covered on its centre is tapped at its edge (212, 180), `isRealTouch: true`, and `coverBeforeScroll` names the cover. A button wholly covered exits with `the whole target stayed covered`. A bare one and one below the fold are tapped on the centre. A missing one exits 1 with its message | PASS |
| A04 | 03 | `touch`, `drag` and `swipe` refuse a page as wide as a desktop and print the command that sets it | scripts/phone.sh:40-42 | `[ "$width" -lt "$DESKTOP_WIDTH" ]`. At 1280 px the three verbs print `the page is 1280 px wide, a desktop — agent-browser --session … set viewport 375 812`. So does a session opened without `start`, exit 1. 1024 and 1279 px are accepted | PASS |
| A05 | 04 | The start agent gets a question the spec can answer | .claude/workflows/feature-pipeline.js:196 | `'- isUiInScope, false only when the spec shows a user nothing on a screen;'` | PASS |
| A06 | 05 | The recorder's brief holds the report path | .claude/workflows/feature-pipeline.js:370-378 | ``const technicalReport = `${validationDir}/technical-validation-${integrated.stamp}.md`;`` used in both briefs | PASS |
| A07 | 06, 07 | Each slice runs coverage and grades its own files | .claude/workflows/feature-pipeline.js:280 | ``--changed ${work.head} --coverage`` … ``Then kill each survivor of \`scripts/mutate-changed.sh ${work.head}\` ``. That script reads committed and uncommitted files, so it works before or after the slice's commit | PASS |
| A08 | 10 | A start stops each server whose worktree is gone | scripts/dev-server.sh:83-85 | `!= *' (deleted)' ]] \|\| kill -- "-$(cat "$file")"`. Run with a stub server: the server of a deleted checkout is gone after another checkout starts, and a live checkout's server stays. The start that follows can report the stopped server, see E01 | PASS |
| A09 | 11 | The printed line says each browser session runs it | apps/mois-des-darons/test/dev-database.setup.ts:28 | `run in the page of each browser session, since the clock is a cookie, then sign in` | PASS |
| A10 | 14 | The screenshots push turns the negotiation off | scripts/pr/publish-screenshots.sh:104 | `git -c push.negotiate=false push`. With `push.negotiate true` in a scratch repository, the base prints `fatal: expected 'acknowledgments', received 'packfile'`, and the branch prints nothing. Both push | PASS |
| A11 | 19 | The knowledge entry on class conflicts is extended | docs/knowledge/conflicting-tailwind-classes-are-not-merged.md:37-41 | `The fix was low-tile:line-clamp-1!`, as at apps/mois-des-darons/site/src/components/organisms/TileFace.tsx:88 | PASS |
| A12 | 30 | CLAUDE.md says being easy to undo never decides what to pick | CLAUDE.md:8 | `Being easy to undo decides whether to ask, never which option to pick: pick the best one.` | PASS |
| A13 | 33 | The workflow entry is settled from the run's record | docs/knowledge/dynamic-workflow-feature-pipeline.md:88-96 | `no-broad-kill refused a command of implementation-05`. The refusal is in docs/kaizen/worktree-wf_d5f8cc96-b8f-7.md at 04:04, inside that agent's run (03:18 to 04:04 in the journal) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed ts and js files>` | exit 0, no output. `oxfmt --check` and `typecheck:tooling` print no error | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any`, `grep -nE '\bas [A-Za-z{]'` | Only prose and `as const` | PASS |
| B03 | Standards checklist, every `reviewer` bullet | changed source files read in full | No finding. The files under `apps/` are Vitest configs and one test setup, so no bullet on screens, services or repositories applies | PASS |
| B04 | The dantotsu's claims are true | docs/dantotsus/the-new-table-no-local-test-saw.md:67 | `a push that changes a migration runs the whole core project of that app`. In the clone, editing the Mois des Darons migration also selects all 633 core files of Pragma, because the pattern names no app. So a push that changes a Pragma page and another app's migration runs both whole. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

In the worktree, the command of each app printed `No test files found` and exited 0, which is no pass (A01, A02). The rows below ran the same commands in the clone, where the changed configs select every test.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed d41fa16c948cbb875ef1d0e4f34a0146de742de1 --coverage --reporter=verbose` | 0, 174 files, 3230 tests. In the worktree, 0, 19 files, 459 tests, `scripts/feature-pipeline-workflow.test.ts` among them | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed d41fa16c948cbb875ef1d0e4f34a0146de742de1 --coverage --reporter=verbose` | 0, 225 files, 1796 tests, `cdk/test/stack.test.ts` among them | PASS |
| C03 | @borso-app/borsouvertures | same command | 0, 241 files, 2577 tests | PASS |
| C04 | @borso-app/borso-fr | same command | 0, 30 files, 378 tests | PASS |
| C05 | @borso-app/archipel | same command | 0, 322 files, 3470 tests | PASS |
| C06 | @borso-app/banana-rush | same command | 0, 50 files, 476 tests | PASS |
| C07 | @borso-app/last-loop-lepin | same command | 0, 150 files, 1892 tests | PASS |
| C08 | @borso-app/pragma | same command | 0, 633 files, 6542 tests | PASS |
| C09 | @borso-app/skull-king | same command | 0, 62 files, 691 tests | PASS |
| C10 | @borso-app/talos | same command | 0, 212 files, 1852 tests | PASS |
| C11 | every app | `test:e2e --changed` | not run: no api/ or domain/ file changed | not applicable |
| C12 | touched workspaces | every `*.utils.ts` has a sibling test | no file without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 01: a changed migration selects the tests | (none found). The dantotsu's hand probe found 225 files, so it ran outside a dot folder (inferred) and missed A01. A test that matches `FILES_THAT_RERUN_EVERY_TEST` against a path under `.claude/worktrees/` would be red today. Counted once, under A01 | FAIL (blocking) |
| D02 | 02: a covered centre is tapped elsewhere, a covered target refused | (none found). With `FIND_BARE_POINT_SCRIPT` returning the centre always, no test fails. The script runs only in a browser. The probe of A03 stands in | FAIL (non-blocking) |
| D03 | 03: a desktop width is refused | (none found). Deleting phone.sh:40-42 fails no test. The probe of A04 stands in | FAIL (non-blocking) |
| D04 | 04: the question on the screen | **structural:** a sentence of the prompt at feature-pipeline.js:196 | PASS |
| D05 | 05: the recorder has the path | `it('tells the recorder where the technical report is, and each slice to meet the gates')` at scripts/feature-pipeline-workflow.test.ts:254, `toContain('at docs/features/pragma/sign-up/validation/technical-validation-2026-12-13-1700.md')`. Red on the script of the base (run) | PASS |
| D06 | 06: coverage in each slice | same test, `toContain('--changed implementation-01-sha --coverage')` at :260-262 | PASS |
| D07 | 07: mutation in each slice | same test, `toContain('scripts/mutate-changed.sh implementation-01-sha')` at :263-265 | PASS |
| D08 | 10: a start stops the servers of deleted worktrees | (none found). Deleting dev-server.sh:83-85 fails no test. The probe of A08 stands in | FAIL (non-blocking) |
| D09 | 11: the printed line | **structural:** one literal at dev-database.setup.ts:28 | PASS |
| D10 | 14: no negotiation on that push | (none found). scripts/pr/publish-screenshots.test.ts never sets `push.negotiate`. The option silences a message and the push succeeds either way. The probe of A10 stands in | FAIL (non-blocking) |

D02, D03, D08 and D10 are non-blocking because the behaviour was seen working and these scripts have no test harness. a51af451e dismissed the same kind of row for `dev-server.sh` and `coverBeforeScroll`.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The process groups named in `borso-dev-servers/*.pgid`, scripts/dev-server.sh:83-86 | Race between the stop and the check that follows it | `kill` returns before the group is gone, then `if running_group` (line 86) reads the same `.pgid` file and finds it alive. Failing case: start an app in a checkout, delete the checkout, create it again at the same path, start again. The start prints `already runs` and the old URL, exits 0, and `curl` on that URL is refused (exit 7) at once, 0.3 s and 1.3 s later. Three runs of three, with a stub server. Introduced: this branch, since `main` left that server up; Fix size: one line, such as removing the `.pgid` file with the kill | FAIL (blocking) |
| E02 | same loop, scripts/dev-server.sh:84 | A process id read long after it was written | The loop leaves the file of a stopped server, so its number can be given to another process. Failing case: a `.pgid` file holds the id of a live process that sits in a deleted folder and leads no group. `kill` fails, `set -e` ends the script, and `start` exits 1 with no message, because the loop sends its errors to `/dev/null` (run with a planted file) | FAIL (non-blocking) |
| E03 | none | Does the diff write to a database or keep module state? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` changes, and no module-level `let`, `Map` or `Set` is added | PASS |

## Blocking findings

- A01, D01 — In a checkout under `.claude/worktrees/`, a changed migration still selects no test, because `**` skips a folder starting with a dot. No test shows it.
- A02 — The same pattern replaces the anchored one of borsouvertures, so a change to its config no longer reruns its tests in a worktree.
- E01 — `dev-server.sh start` in a checkout deleted and created again at the same path prints the URL of the server it has just stopped, and exits 0.

## Non-blocking findings

- B04 — The dantotsu says a migration reruns the core tests of its own app. It reruns those of every app in the push.
- D02 — No test for the tap on the visible part of a covered target.
- D03 — No test for the refusal of a desktop width.
- D08 — No test for the stop of servers whose worktree is gone.
- D10 — No test for `push.negotiate=false`.
- E02 — A stale `.pgid` file whose number was reused can end `start` with exit 1 and no message.

## Notes

- `docs/adr/2026-12-25T1820-iphone-simulator-on-github-macos-machines.md` goes from proposed to accepted, and no inventory row says so. Row 29 only says « fixed: in #586 ». Should that row name it?
- Row 03 calls a desktop 1280 px, the default width of `agent-browser`. A page at 1024 or 1279 px still passes. Is that wanted, for tablets?
- The stub server of E01 and E02 is a small HTTP server in place of `pnpm dev`. The real one was not started for these rows.

## Verdict: FAIL
