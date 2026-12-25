# Technical validation — Friction inventory of PRs #579 and #586

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-579
- Base: d41fa16c948cbb875ef1d0e4f34a0146de742de1
- Run at: 2026-12-25T23:50:34Z
- Round: 2
- Reviewed: 29b47cbac73f0af80002bf8c53c588fa51da96d9
- Touched workspaces: repository root (`scripts/`), the nine applications under `apps/` (their `vitest.config.ts`)

The three blocking defects of round 1 are fixed. The fix brings one non-blocking loss: in a checkout with no dot folder in its path, the root suite no longer reruns when an app's Vite or Vitest config changes. This round reads only `7c0bd589d9546f6f96c278e1d4fd0e21665010c6..HEAD`. Every other row stands in [`technical-validation-2026-12-25-2313.md`](technical-validation-2026-12-25-2313.md). 0 use cases routed to /visual-validation.

"The worktree" is this validator's checkout, under `/home/user/borso.fr/.claude/worktrees/`. "The clone" is a clone of the same commit at a path with no dot folder.

## A. Correctness vs spec

Inventory rows 35 and 36, and the change to row 29, are the only decisions added since round 1.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 35 | The rerun triggers work in a worktree under `.claude/`, for every app | scripts/vitest-coverage-gate.ts:17-21 | `join(fileURLToPath(new URL('.', configUrl)), pattern)`. Counts under R01 and R03 | PASS |
| A02 | 35 | The shared list replaces the copies and loses nothing | vitest.config.ts:10 | `forceRerunTriggers: listFilesThatRerunEveryTest(import.meta.url)` names the root folder only, where `main` had `'**/{vitest,vite}.config.*'`. Failing case, in the clone: set `LOCAL_API_PORT` to 3999 in `apps/pragma/vite.config.ts` and add a comment to `scripts/phone.sh`, then `pnpm exec vitest run --changed HEAD`. It prints `No test files found` and exits 0. With an app's `vite.config.ts` changed, the pattern of `main` selects 176 files, among them `scripts/dev-ports.test.ts`, which reads that file from disk and fails on the wrong port (run). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A03 | 36 | The record goes with the server | scripts/dev-server.sh:84 | `{ kill -- "-$(cat "$file")" \|\| true; rm -f "$file"; }`. Runs under R04 | PASS |
| A04 | 29 | The ADR of the simulator is now `accepted` | docs/adr/2026-12-25T1820-iphone-simulator-on-github-macos-machines.md:3 | `- **Status:** accepted` | PASS |

A02 is non-blocking for three reasons. CI runs the whole root suite (`pnpm exec vitest run --coverage`, .github/workflows/ci.yml:59), so nothing wrong merges. The pre-push starts the root suite only when `scripts/` or `lint-rules/` also changes (.husky/pre-push:298). The old pattern never fired in a worktree under `.claude/`.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a changed migration selects no test in a worktree | `29b47cbac` scripts/vitest-coverage-gate.ts:17-21. In the worktree, one blank line in a migration of each app that has some, then `vitest list --project core --filesOnly --changed HEAD`: archipel 322 files, banana-rush 50, borsouvertures 241, last-loop-lepin 150, mois-des-darons 225 (`cdk/test/stack.test.ts` among them), pragma 633, skull-king 62, talos 212 | PASS |
| R02 | D01, no test shows it | `29b47cbac` scripts/vitest-coverage-gate.test.ts:5, `it('names the folder of the config whole, because a glob skips the dot folder of a worktree')`. Red when the function returns `'**/' + pattern` (run) | PASS |
| R03 | A02, borsouvertures lost its anchored pattern | `29b47cbac` apps/borsouvertures/vitest.config.ts:24-27. In the worktree, a comment in its `vitest.config.ts` selects 241 files. The same edit selects the whole suite in the eight other apps, borso-fr included (30 files) | PASS |
| R04 | E01, a start prints the address of the server it has just stopped | `29b47cbac` scripts/dev-server.sh:84. Checkout deleted, created again at the same path, started again. Six stub runs of six print a URL that answers from the new process. The real Mois des Darons server, site, API and Postgres, does the same: old process group gone, `200` on the site and on `/api/me` | PASS |
| R05 | D02, dismissed: the tap script runs only in a browser, and the root suite starts none; it was run on a button wholly covered | The claim holds. vitest.config.ts:12 has `environment: 'node'`, and the one test that calls the phone tools plants a fake `agent-browser`. Run in a real browser: a target covered on its centre is tapped at its edge (170, 140) with `isRealTouch: true`, and a wholly covered one exits 1 with `the whole target stayed covered`. The run on the chart was not repeated | PASS |
| R06 | D10, dismissed: the option changes a message, and the push succeeds either way | The claim holds. In a scratch repository with `push.negotiate true`, an orphan commit pushes with exit 0 both ways. Only the push without the option prints `fatal: expected 'acknowledgments', received 'packfile'` | PASS |
| R07 | B04, a migration reran the tests of every app in the push | `29b47cbac`. A changed Mois des Darons migration now selects 0 files of Pragma, so the dantotsu's sentence on cost is true | PASS |
| R08 | D03, no test for the desktop width | `29b47cbac` scripts/local-servers.test.ts:48. Red without the check of scripts/phone.sh (run) | PASS |
| R09 | D08, no test for the stop of orphan servers | `29b47cbac` scripts/local-servers.test.ts:21. Red without the loop, and red when the record is kept (both run) | PASS |
| R10 | E02, a reused process id ends `start` with exit 1 and no message | `29b47cbac` scripts/dev-server.sh:84. With a planted record of a live process that leads no group, `start` exits 0, removes the record and leaves that process alive | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 13 changed ts files>` | exit 0, no output. `oxfmt --check` and `typecheck:tooling` print no error | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nwE 'any\|as'` on the changed files of `scripts/` | Only `as const` and the word in a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | files changed since round 1 read in full | No finding. The files under `apps/` are Vitest configs. Both new test files name the behaviour and its condition | PASS |

## C. Tests pass

`<sha>` is `7c0bd589d9546f6f96c278e1d4fd0e21665010c6`. Every command ran in the worktree, where round 1 selected nothing for the apps.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root | `pnpm exec vitest run --changed <sha> --coverage --reporter=verbose` | 0, 176 files, 3233 tests, `scripts/local-servers.test.ts` and `scripts/vitest-coverage-gate.test.ts` among them | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed <sha> --coverage --reporter=verbose` | 0, 225 files, 1796 tests | PASS |
| C03 | @borso-app/borsouvertures | same command | 0, 241 files, 2577 tests | PASS |
| C04 | @borso-app/borso-fr | same command | 0, 30 files, 378 tests | PASS |
| C05 | @borso-app/archipel | same command | 0, 322 files, 3470 tests | PASS |
| C06 | @borso-app/banana-rush | same command | 0, 50 files, 476 tests | PASS |
| C07 | @borso-app/last-loop-lepin | same command | 0, 150 files, 1892 tests | PASS |
| C08 | @borso-app/pragma | same command | 0, 633 files, 6542 tests | PASS |
| C09 | @borso-app/skull-king | same command | 0, 62 files, 691 tests | PASS |
| C10 | @borso-app/talos | same command | 0, 212 files, 1852 tests | PASS |
| C11 | every app | `test:e2e --changed` | not run: no api/ or domain/ file changed | not applicable |
| C12 | `scripts/`, `apps/` | every `*.utils.ts` has a sibling test | no file without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 35: the triggers name the folder of a worktree | `it('names the folder of the config whole, because a glob skips the dot folder of a worktree')` at scripts/vitest-coverage-gate.test.ts:5, `'/repo/.claude/worktrees/a/apps/pragma/api/src/database/migrations/*.sql'` at :10 | PASS |
| D02 | 36: the start prints the new server's address | `it.runIf(…)('stops the server whose checkout is gone, and forgets it')` at scripts/local-servers.test.ts:21, `expect(existsSync(orphanFile)).toBe(false)` at :42. The orphan has another label than the started server, so the test holds the removal of the record, which is the cause, and not the printed address of a checkout at the same path. R04 ran that case | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | The process groups named in `borso-dev-servers/*.pgid`, scripts/dev-server.sh:83-91 | Race between the stop and the start that follows it | The record is gone before `running_group` reads it, so the start always launches a server of its own. When the old one takes 1.5 s to end and holds a port the new one insists on, the start exits 1 and prints `EADDRINUSE` (stub), never a dead address. The real server did not meet it | PASS |
| E02 | none | Does the diff write to a database or keep module state? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` changes, and no module-level `let`, `Map` or `Set` is added | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — At the root, a changed `vite.config.ts` or `vitest.config.ts` of an app no longer reruns the root suite, so `scripts/dev-ports.test.ts` can miss a wrong port until CI.

## Notes

- No row is UNVERIFIABLE.

## Verdict: PASS
