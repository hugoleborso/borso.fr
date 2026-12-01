# Technical validation — Friction inventory of PR #450

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-450
- Base: 1febd5f06dc160d8503a638ca64e1a1181998a6d
- Run at: 2026-12-01T02:42:31Z
- Round: 1
- Reviewed: 8c4981a30ef0e7c05c6524e6e6edf00cfd8fbc6e
- Touched workspaces: @borso-app/talos, repository root (`scripts/hooks`)

HEAD moved to `25021cc5` during the review. `git diff --name-only 8c4981a3 HEAD -- . ':!docs/features' ':!docs/kaizen'` printed nothing (only the friction log moved), so tests and probes ran in the working tree. No merge commit sits above the base.

The claims checked are the inventory's `dantotsu:`, `merge into`, `fixed:` and `knowledge:` decisions (rows 01, 02, 03, 04, 09, 10, 16). The `no-op` rows (05, 06, 07, 08, 11 to 15, 17 to 19) change no code and get no row. `cost.md` holds no decision.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 01, dantotsu *Eradication* | After the install, `hook.ts` runs itself again in a new process with the same arguments and stdin, and exits with that process's status | scripts/hooks/hook.ts:21-23 | `spawnSync('bash', [INSTALL_SCRIPT], …)` / `const rerun = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit' });` / `process.exit(rerun.status ?? 1);` | PASS |
| A02 | 01, dantotsu *Proof* | A fresh clone run by Node 22 now exits 0 and writes the environment file; the base `hook.ts` exits 1 and writes nothing | scripts/hooks/hook.ts:15-25 | Probe (measured, `/opt/node22/bin/node`, `git archive` of `scripts/` with no `node_modules`, a stub install that links `node_modules`, SessionStart input on stdin): base `hook.ts` → `exit=1`, `Cannot find package 'oxc-parser'`, no env file. Branch `hook.ts` → `exit=0`, env file holds `export PATH="$HOME/.local/bin:$PATH"` and `export PLAYWRIGHT_BROWSERS_PATH=…`. The stdin reached the child, because the `session-start` check ran in it | PASS |
| A03 | 01, dantotsu *Eradication* "level 1 … whatever Node runs the hook" | The rerun is bounded: an install that cannot produce `node_modules` ends the hook, as the base did after one retry | scripts/hooks/hook.ts:19-23 | Failing case (measured): same probe with `install-repo-deps.sh` replaced by `exit 1` (as `pnpm install --frozen-lockfile` does offline or on a stale lockfile). Branch `hook.ts` ran the install **107 times in 15 s** and never exited (`timeout 15` → `exit=124`); each child hits `ERR_MODULE_NOT_FOUND`, installs, and spawns the next child, while every ancestor waits in `spawnSync`. Base `hook.ts` on the same input: 1 install, `exit=1`. Every hook event (`SessionStart`, `PreToolUse`, …) calls `hook.ts` per `.claude/settings.json:13-56`, so each tool call in such a checkout spins a fork chain until the harness kills it. A depth guard (an environment variable set on the child, exit 1 when already set) bounds it | FAIL (blocking) |
| A04 | 02, 03, 04 → merged into the dantotsu | The dantotsu names the dropped-variant verification (03) and the misfiled engine warnings (04) | docs/dantotsus/a-retried-import-node-22-had-already-cached.md, *Detection failure causes* | `**Verification:** the measured artifact was not the merged one.` / `**Monitoring:** … The working-conditions wall \`session-start-never-installed\` matched every line` | PASS |
| A05 | 01, dantotsu *User impact* count | 9 engine-warning lines in the friction logs | docs/dantotsus/a-retried-import-node-22-had-already-cached.md, *User impact* | `grep -rh "Unsupported engine\|node >=24" docs/kaizen \| wc -l` → `9` at the reviewed SHA | PASS |
| A06 | 01, dantotsu *Similar instances* | One other dynamic import, never retried | scripts/standards/run-node-checks.ts:62 | `grep -rn "await import(" scripts --include=*.ts \| grep -v test` → hook.ts:17 and `await import(pathToFileURL(resolve(job.script)).href);`, no retry around it | PASS |
| A07 | 09, fixed | A test runs the real `getDefaultIntegrations({})` through the filter and expects one `hono` integration | apps/talos/api/src/helpers/observability/error-reporting.adapter.test.ts:113-122 | `await vi.importActual<typeof import('@sentry/aws-serverless')>('@sentry/aws-serverless');` / `expect(names.filter((name) => /hono/iu.test(name))).toStrictEqual(['Hono']);` | PASS |
| A08 | 09, "failed with the filter set to another name (measured)" | The new test fails when the filter misses the default Hono integration | apps/talos/api/src/helpers/observability/error-reporting.adapter.ts:19 | Probe (measured): `new Set(['NodeFetch', 'HonoRenamed'])` → `× removes the default Hono integration, so a renamed one cannot report refusals beside ours`, `+ "Hono"` at test.ts:121. Reverted | PASS |
| A09 | 10, knowledge | Entry `sentry-hono-integration-reports-every-error-without-a-status` exists with a trigger a hook can match | docs/knowledge/sentry-hono-integration-reports-every-error-without-a-status.md:1-9 | `paths: - 'apps/*/api/src/helpers/observability/error-reporting.adapter.ts'`; `scripts/check-knowledge-triggers.sh` → `163 knowledge entries, each with a trigger a hook can match`, exit 0; `check-negative-claims-are-dated.sh` exit 0. It fired on this review's own commands | PASS |
| A10 | 16, fixed | `hook.test.ts` deleted; `session-start-loads-no-package.test.ts` covers more import shapes | scripts/hooks/session-start-loads-no-package.test.ts:5,33-50 | `RUNTIME_IMPORT = /^(?:import\|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?'([^']+)'/gmu` with tests for multi-line, side-effect and re-export imports; `D scripts/hooks/hook.test.ts` in the diff. Coverage loss in D04 | PASS |
| A11 | dantotsu front matter | Front matter is complete and resolvable | docs/dantotsus/a-retried-import-node-22-had-already-cached.md:1-15 | `node --import ./scripts/typescript-resolve.mjs scripts/quality/check-dantotsu-front-matter.ts` → `360 dantotsus carry a complete, resolvable front matter`, exit 0 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware scripts/hooks/hook.ts apps/talos/api/src/helpers/observability/error-reporting.adapter.test.ts` | exit 0, no diagnostics | PASS |
| B02 | No abbreviations / 1-letter locals | read the changed lines | `rerun`, `names`, `integration`, `getDefaultIntegrations`; none found | PASS |
| B03 | Magic numbers and strings named | read the changed lines | `rerun.status ?? 1` is the exit fallback for a child killed by a signal; the base file used no constant for exit codes either. `/hono/iu` is a one-use test predicate | PASS |
| B04 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on changed files | only `expect.any(Function)` at test.ts:226,235 (pre-existing, vitest matcher) | PASS |
| B05 | `noUncheckedIndexedAccess` | read the changed lines | no index access added | PASS |
| B06 | `useEffect` smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B07 | Standards checklist (`reviewer` bullets) | changed source files under `apps/` or `infra/`, tests excluded | none: the only `apps/` change is a test file and `scripts/hooks/hook.ts` sits outside `apps/` and `infra/`. Test name at test.ts:113 states behaviour and condition (10-testing) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 1febd5f0…) --coverage --reporter=verbose` | 0; ran `api/src/helpers/observability/error-reporting.adapter.test.ts`, 14 passed, the new test among them | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 1febd5f0…) --reporter=verbose` | 0; `No test files found`. Correct: back-e2e excludes `*.adapter.test.ts`, the only talos file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 1febd5f0…) apps/talos` | 0; `error-reporting.adapter.ts` 49 killed, 0 survived, score 100.00 | PASS |
| C04 | repository root | `pnpm exec vitest run --changed $(git rev-parse 1febd5f0…) --reporter=verbose` | 0 but `No test files found`: `session-start-loads-no-package.test.ts` reads `hook.ts` with `readFileSync`, so `--changed` misses it. Not counted as a pass; see C05 | PASS (via C05) |
| C05 | repository root | `pnpm exec vitest run scripts/hooks/session-start-loads-no-package.test.ts --reporter=verbose`, then `pnpm exec vitest run scripts/hooks` | 0; 4 passed, then 39 files / 647 tests passed | PASS |
| C06 | `*.utils.ts` siblings | `ls` in touched folders | no `*.utils.ts` in `scripts/hooks/` changed or in `apps/talos/api/src/helpers/observability/` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 01: after a fresh-clone install, `hook.ts` loads its checks in a new process and the SessionStart check writes the env file | (none found). The dantotsu's own *Detection failure causes* says "no test reaches the retry", and this sweep exists because the previous fix to the same path shipped unverified. A test is feasible and deterministic: spawn `hook.ts` from a copy of `scripts/` with no `node_modules` and a stub install script, as the A02 and A03 probes did, and assert exit 0 plus the env file. Without it the A03 regression shipped unseen | FAIL (blocking) |
| D02 | 01: an install that fails leaves the hook bounded | (none found). The A03 probe is the failing case | FAIL (blocking) |
| D03 | 09: a renamed default Hono integration cannot pass the filter | `it('removes the default Hono integration, so a renamed one cannot report refusals beside ours', …)` at apps/talos/api/src/helpers/observability/error-reporting.adapter.test.ts:113; assertion `expect(names.filter((name) => /hono/iu.test(name))).toStrictEqual(['Hono']);` at :121, shown to fail under the A08 mutation | PASS |
| D04 | 16: the surviving test guards "hook.ts loads no package before the install" | `it('loads no package, because it is the hook that installs node_modules', …)` at scripts/hooks/session-start-loads-no-package.test.ts:69, assertion `expect(listPackagesReachedFrom(resolve(import.meta.dirname, 'hook.ts'))).toEqual([]);` at :70. The deleted `hook.test.ts` had a positive control, `it('would see a package that a statically imported check loads', …)` asserting `toContain('oxc-parser')` from `hook-events.ts`, and nothing replaced it. Failing case (measured): change session-start-loads-no-package.test.ts:25 so `listPackagesReachedFrom` never follows a relative import → all 4 tests still pass, so a later `import … from './hook-events.ts'` at the top of `hook.ts` (which reaches `oxc-parser`) would pass the guard. Reverted | FAIL (non-blocking) |
| D05 | 10: the knowledge entry's claim that a test reads the vendor's real default list | **structural:** the entry describes D03's test, which calls `vi.importActual` at test.ts:115 rather than the mocked module of :45 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff 1febd5f0...8c4981a3 -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The diff adds no module-level `let`, `Map` or `Set`; `hook.ts` is a per-invocation CLI process | PASS |

## Blocking findings

- A03 — after an install that fails, `hook.ts` respawns itself without bound (107 installs in 15 s, never exits), where the base exited 1 after one retry; every hook event in that checkout spins.
- D01 — no test runs the fresh-clone rerun path the dantotsu eradicates, the same verification gap the dantotsu names as the cause.
- D02 — no test holds the hook bounded when the install fails.

## Non-blocking findings

- D04 — deleting `hook.test.ts` dropped the positive control that proved the import walk follows relative imports; the surviving guard passes with the walk disabled.

## Notes

- `process.argv.slice(1)` drops `process.execArgv`. `.claude/settings.json` passes no Node flag today, so nothing breaks now. Should the rerun pass `[...process.execArgv, ...process.argv.slice(1)]` so a future flag survives?
- The rerun also replays a missing package that is not caused by a fresh clone (a typo'd import in a check). With the A03 guard in place that becomes one extra install and exit 1. Is one install per hook event acceptable in that case, or should the guard also skip the install when `node_modules` already exists?

## Verdict: FAIL
