# Technical validation — Friction inventory of PR #450

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-450
- Base: 1febd5f06dc160d8503a638ca64e1a1181998a6d
- Run at: 2026-12-01T02:49:40Z
- Round: 2
- Reviewed: 5df75a1dbeee6f5b84121889a9f40dee87f8a4bd
- Touched workspaces: repository root (`scripts/hooks`). No `apps/talos` file moved since round 1

This round reads `git diff 8c4981a30ef0e7c05c6524e6e6edf00cfd8fbc6e..HEAD`. HEAD stayed at `5df75a1d` for the whole review, and no merge commit sits in that range. The fix commits add new scope that round 1 never read: `scripts/hooks/load-checks.core.ts` and its test (new), plus a refactor of `locateCallerCheckout` in `scripts/hooks/hook-runner.adapter.ts`. Categories A and D are walked for those files below.

Commit `65cbd338` claims fixes for A03, D01, D02 and D04, and answers both round-1 notes. Each claim gets an R row.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A12 | 01, dantotsu *Eradication* (amended) | The rerun carries `BORSO_HOOK_RERUN_AFTER_INSTALL=1`, and a rerun that still misses a package throws instead of installing again | scripts/hooks/hook.ts:12,18; scripts/hooks/load-checks.core.ts:11 | `const env = { ...process.env, [RERUN_MARKER]: '1' };` / `loadChecksOrRerun(importChecks, process.env[RERUN_MARKER] ? null : installAndRerun)` / `if (installAndRerun === null \|\| !isMissingPackage) throw error;` | PASS |
| A13 | 01, dantotsu *Eradication* "same Node flags, arguments and stdin" | The rerun passes `process.execArgv` | scripts/hooks/hook.ts:13-14 | `const argv = [...process.execArgv, ...process.argv.slice(1)];` / `spawnSync(process.execPath, argv, { stdio: 'inherit', env })` | PASS |
| A14 | 01, dantotsu *Proof* (third bullet) | Install replaced by `exit 1` on Node 22 → exit 1 after one rerun | scripts/hooks/hook.ts:10-15 | Probe (measured, `/opt/node22/bin/node`, `git archive HEAD scripts` with no `node_modules`, install stub logs a line then `exit 1`, SessionStart input on stdin, `timeout 15`): `exit=1`, the stub ran **1** time, stderr ends in `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'oxc-parser'`. Round 1's same probe gave 107 installs and `exit=124` | PASS |
| A15 | 01, dantotsu *Proof* (second bullet) | A fresh clone run by Node 22 still exits 0 and writes the environment file | scripts/hooks/hook.ts:10-18 | Probe (measured, same setup, stub install links `node_modules`): `exit=0`, env file holds `export PATH="$HOME/.local/bin:$PATH"` and `export PLAYWRIGHT_BROWSERS_PATH=/root/.cache/borso-pw-browsers`. The stub logged 2 runs: the hook's one install plus the one `session-start.core.ts:44` runs itself, as on the base | PASS |
| A16 | dantotsu front matter | The added `eradication-paths` resolve | docs/dantotsus/a-retried-import-node-22-had-already-cached.md:9 | `eradication-paths: [scripts/hooks/hook.ts, scripts/hooks/load-checks.core.ts, scripts/hooks/load-checks.core.test.ts]`; `check-dantotsu-front-matter.ts` → `360 dantotsus carry a complete, resolvable front matter`, exit 0 | PASS |
| A17 | none (commit `fbf0a490`) | `locateCallerCheckout` reuses `runCommand`; with no `cwd` in the input it now falls back to the project directory | scripts/hooks/hook-runner.adapter.ts:54-56 | `const root = runCommand('git', ['-C', input.cwd ?? '.', 'rev-parse', '--show-toplevel']);` with `runCommand` spawning at `cwd: PROJECT_DIRECTORY` (:34). The inventory names no such change; the `refactor:` commit names the dropped property (fallback to the hook process's cwd), as CLAUDE.md asks | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 (blocking): an install that fails makes `hook.ts` respawn without bound | `65cbd338` scripts/hooks/hook.ts:12,18, scripts/hooks/load-checks.core.ts:11. The round-1 probe rerun gives 1 install and `exit=1` (A14) | PASS |
| R02 | D01 (blocking): no test runs the rerun path | `65cbd338` scripts/hooks/load-checks.core.test.ts:34-41, `it('installs and reruns in a new process when a package is missing', …)`, assertion `expect(installAndRerun).toHaveBeenCalledOnce();` at :40. The test holds the decision through an injected effect. The commit's reason for not spawning a real process ("no vitest process runs without node_modules") holds: vitest itself is a package. The Node 22 behaviour is measured in the dantotsu *Proof* and in A14/A15 | PASS |
| R03 | D02 (blocking): no test holds the hook bounded when the install fails | `65cbd338` scripts/hooks/load-checks.core.test.ts:43-45, `it('throws when the rerun still misses a package, so a failed install ends the hook', …)`, assertion `.rejects.toBe(missingPackage)` at :44 | PASS |
| R04 | D04 (non-blocking, claimed fixed): the import walk has no positive control | `65cbd338` scripts/hooks/session-start-loads-no-package.test.ts:75-79, assertion `toContainEqual(expect.stringMatching(/comment-only-change\.core\.ts: oxc-parser$/u))`. Probe (measured): the round-1 mutation (walk never follows a relative import, :25) now gives `× would see a package that a check reached through relative imports loads`, 1 failed / 4 passed. Reverted | PASS |
| R05 | Note 2 answer: "skipping the install when node_modules exists would break a clone whose node_modules is stale" | `65cbd338` commit body. Holds by reading: a stale `node_modules` lacking a newly added package raises the same `ERR_MODULE_NOT_FOUND`, and the install is what repairs it; the marker bounds the cost to one install per hook event | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B08 | Lint clean | `pnpm exec oxlint --type-aware scripts/hooks/hook.ts scripts/hooks/load-checks.core.ts scripts/hooks/load-checks.core.test.ts scripts/hooks/hook-runner.adapter.ts scripts/hooks/session-start-loads-no-package.test.ts` | exit 0, no diagnostics | PASS |
| B09 | No abbreviations / 1-letter locals | read the changed lines | `RERUN_MARKER`, `installAndRerun`, `importChecks`, `isMissingPackage`, `failingWith`, `spyRerun`. `env` and `argv` at hook.ts:12-13 are Node's own names for the `spawnSync` option and `process.argv`; none found | PASS |
| B10 | Magic numbers and strings named | read the changed lines | `RERUN_MARKER` named at hook.ts:7. `'ERR_MODULE_NOT_FOUND'` at load-checks.core.ts:10 is Node's error code, used once, as on the base | PASS |
| B11 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on the changed files | none found | PASS |
| B12 | `noUncheckedIndexedAccess` | read the changed lines | `process.env[RERUN_MARKER]` at hook.ts:18 is read as `string \| undefined` and only tested for truthiness; no other index access | PASS |
| B13 | `useEffect` smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B14 | Blueprint claim matches the file's layer | read `.claude/skills/blueprint/blueprint-index.md` | `// @FollowsBlueprint utils-pure-module` at scripts/hooks/load-checks.core.ts:1, a `.core.ts` file, while the index lists `utils-pure-module` for layer `utils` ("Pure Utility Module", `member-color.utils.ts`). The test claims `test-pure-unit`, whose index entry covers `*.core.ts`. Nothing breaks if it ships; the blueprint report counts this file under the wrong layer. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B15 | Standards checklist (`reviewer` bullets) | changed source files under `apps/` or `infra/` | none: every file changed since round 1 sits under `scripts/` or `docs/` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C07 | repository root | `pnpm exec vitest run --changed $(git rev-parse 8c4981a30ef0e7c05c6524e6e6edf00cfd8fbc6e) --reporter=verbose` | 0; ran `scripts/hooks/session-start-loads-no-package.test.ts` (5 tests) and `scripts/hooks/load-checks.core.test.ts` (4 tests), 9 passed | PASS |
| C08 | repository root | `pnpm exec vitest run scripts/hooks` | 0; 40 files, 652 tests passed | PASS |
| C09 | repository root | `pnpm exec vitest run scripts/hooks/load-checks.core.test.ts --coverage --coverage.include=scripts/hooks/load-checks.core.ts` | 0; 100% statements, branches, functions, lines | PASS |
| C10 | repository root | `scripts/mutate-changed.sh $(git rev-parse 8c4981a30ef0e7c05c6524e6e6edf00cfd8fbc6e) scripts/hooks` | **1**; `load-checks.core.ts` 15 killed, **3 survived**, score 83.33, `Final mutation score 83.33 under breaking threshold 100`, `[mutate-changed] mutation failed for: tooling: 1 file(s)`. Survivors, all at load-checks.core.ts:10: `error instanceof Error && 'code' in error \|\| error.code === 'ERR_MODULE_NOT_FOUND'`, `true && error.code === 'ERR_MODULE_NOT_FOUND'`, and `error instanceof Error && 'code' in error && true`. Failing case for the last: an `Error` carrying another code (for example `ERR_UNKNOWN_FILE_EXTENSION`) thrown by `importChecks` → the mutant installs and reruns where the code must rethrow; the test at :47-54 sends only `new Error('syntax')` with no `code` and the string `'not an error'`, so no test sets that condition. The first two survive because no test throws a non-`Error` object that carries `code: 'ERR_MODULE_NOT_FOUND'`. CI runs the same script on every pull request | FAIL (blocking) |
| C11 | `*.utils.ts` siblings | `ls scripts/hooks` | no `*.utils.ts` added or changed since round 1 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D06 | 01: the checks load, nothing is installed | `it('returns the checks when they load, and reruns nothing', …)` at scripts/hooks/load-checks.core.test.ts:27; assertions `.resolves.toBe(CHECKS)` at :30 and `expect(installAndRerun).not.toHaveBeenCalled();` at :31 | PASS |
| D07 | 01: a missing package installs and reruns once | `it('installs and reruns in a new process when a package is missing', …)` at scripts/hooks/load-checks.core.test.ts:34; assertion `expect(installAndRerun).toHaveBeenCalledOnce();` at :40 | PASS |
| D08 | 01: a rerun that still misses a package ends the hook without a second install | `it('throws when the rerun still misses a package, so a failed install ends the hook', …)` at scripts/hooks/load-checks.core.test.ts:43; assertion `.rejects.toBe(missingPackage)` at :44 | PASS |
| D09 | 01: the marker is set on the child and read on the next load | **structural:** `[RERUN_MARKER]: '1'` at scripts/hooks/hook.ts:12 sets it on the only spawned rerun, and :18 passes `null` whenever it is set; measured end to end in A14 | PASS |
| D10 | 01: any failure other than a missing package throws without installing | `it('throws any other failure without installing', …)` at scripts/hooks/load-checks.core.test.ts:47; assertions `.rejects.toBe(failure)` at :51 and `not.toHaveBeenCalled()` at :52. Partial: no case throws an `Error` that carries a code other than `ERR_MODULE_NOT_FOUND`, which is the gap C10's third survivor shows. Counted once, in C10 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E02 | none | Does the round-2 diff write to a database or keep state? | `git diff 8c4981a3..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on hook.ts, load-checks.core.ts and hook-runner.adapter.ts prints nothing (exit 1). The rerun marker lives in one child process's environment, per hook invocation | PASS |

## Blocking findings

- C10 — `scripts/mutate-changed.sh` exits 1 on `scripts/hooks/load-checks.core.ts` with 3 surviving mutants of the `isMissingPackage` condition at :10; no test throws an `Error` with a code other than `ERR_MODULE_NOT_FOUND`, nor a non-`Error` carrying that code. CI runs the same gate.

## Non-blocking findings

- B14 — `load-checks.core.ts:1` claims the `utils-pure-module` blueprint, a `utils`-layer entry, on a `.core.ts` file.

## Notes

- `load-checks.core.test.ts` uses `vi.fn` for the injected rerun, while the `test-pure-unit` blueprint it claims says "no mock". The spy stands in for a `never`-returning effect that exits the process, so is a spy the accepted shape here, or should the core return a decision (`'loaded' | 'rerun' | 'throw'`) that hook.ts acts on?
- `locateCallerCheckout` now resolves a relative `input.cwd` against `PROJECT_DIRECTORY` rather than the hook process's cwd. Claude Code sends an absolute `cwd` in every hook input this review saw, so nothing breaks today. Is an absolute `cwd` part of the hook input contract?

## Verdict: FAIL
