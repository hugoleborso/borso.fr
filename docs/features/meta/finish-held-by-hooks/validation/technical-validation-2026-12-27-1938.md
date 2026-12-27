# Technical validation — A feature cannot ship on a failed check, or end half finished

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/nice-clarke-8f7x9u
- Base: 438ad0b34c4ec8af6036e109e8da55084ad8f550
- Run at: 2026-12-27T19:42:00Z
- Round: 1
- Reviewed: 2b7bd64d320c943bd2895d4646f322e6c8cc90bb
- Touched workspaces: repository root (`scripts/`, `.github/`, `.claude/`, `docs/`)

The spec is in the short form. The files come from the diff. 0 use cases routed to /visual-validation; no screen changed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Refused at opening and in CI while the newest report of a kind and folder says FAIL | scripts/pr/feature-records.core.ts:171 | `...checkVerdicts(records, app, head, run),` in `checkApp`, which both `scripts/pr/check-feature-records.ts` (CI) and `api-change-needs-validation.core.ts` (opening) reach | PASS |
| A02 | Behaviour 1 | A PASS for one app does not answer the FAIL of another, visual reports | scripts/pr/feature-records.core.ts:83 | `return graded === null \|\| new RegExp(...).test(graded[0])`, read from the `- App:` line | PASS |
| A03 | Behaviour 1 | The same, technical reports | scripts/pr/feature-records.core.ts:24, 83 | `GRADED_APPS = /^- App: .*/mu`. The technical report's format has no `- App:` line. It names its apps on `- Touched workspaces:`, so `graded === null` and every technical report counts for every app. **Failing case:** one `docs/features/meta/x` folder, a branch changing `apps/pragma/api/a.ts` and `apps/talos/api/a.ts`, `technical-validation-…-1000.md` with `Touched workspaces: @borso-app/pragma` and `Verdict: FAIL`, then `…-1100.md` with `Touched workspaces: @borso-app/talos` and `Verdict: PASS`. `checkFeatureRecords` returns `[]`, where the spec refuses pragma. Probed. Technical reports of one folder do name different apps: `offline-writes-fail-at-once` has `…-1600.md` on last-loop-lepin, then `…-1630.md` on archipel | FAIL (blocking) |
| A04 | Behaviour 2 | A session that merged a feature is stopped, and told which step is missing | scripts/hooks/checks/feature-is-finished.core.ts:67-80, scripts/hooks/hook-events.ts:89 | `Stop: [screensShown, featureIsFinished]`; the reason lists each missing step | PASS |
| A05 | Behaviour 2 | A step is missing until it is done | scripts/hooks/checks/feature-is-finished.core.ts:68, 71, 75 | `later.some((call) => isKaizenStart(call, number))` reads the tool call and never its result. **Failing case:** a merge of #7 that changed `apps/`, then `create_session` with "after-task-kaizen on merged PR #7", whose `tool_result` is `is_error: true` because `kaizen-sweep-is-seeded` refused it (`operator-messages.md` not pushed yet), then a successful rename. The hook returns `pass` with no kaizen started. A `set_session_title` that returned an error passes the same way. Both probed. The merge itself is confirmed with GitHub (line 36), these three steps are not | FAIL (blocking) |
| A06 | Behaviour 2 | Same, whatever the merge command | scripts/hooks/checks/feature-is-finished.core.ts:30 | `if (call?.kind !== 'merge' \|\| call.number === '') return [];`. **Failing case:** `gh pr merge --squash` on the feature's branch, which `merge-deploys-prod` accepts as a merge of the current branch, gives `pass` with every step missing (probed). Non-blocking because `/check-feature-success` step 3 prescribes the numbered `gh api` form, which is caught, as are `gh pr merge 7` and the GitHub tool | FAIL (non-blocking) |
| A07 | Behaviour 2 | Kaizen owed on `apps/`, `packages/shared/`, `infra/` | feature-is-finished.core.ts:6, 62 | `/^(?:apps\|packages\/shared\|infra)\//u` | PASS |
| A08 | Behaviour 2 | Check owed when the spec holds a query under *Success* | feature-is-finished.core.ts:8, 63 | `/^#+ Success$(?:\n(?!#).*)*\bSELECT\b/imu`, which fits the `### Success` heading of `/specification`'s template | PASS |
| A09 | Behaviour 2 | Title owed in both cases, and when the merge carried a spec | feature-is-finished.core.ts:66 | `const isEndingDue = isKaizenDue \|\| specs.length > 0;` (a check is due only with a spec) | PASS |
| A10 | Behaviour 3 | Once a turn, never a loop | feature-is-finished.core.ts:84 | `if (input.stop_hook_active === true) return PASS;`. A `screens-shown` block in the same stop is joined to this one by `renderBlocks`, so neither hides the other | PASS |
| A11 | Behaviour 3 | A sweep and a dependency bump owe nothing | feature-is-finished.core.ts:9, 57 | `/^(?:docs: lessons from PR\|(?:build\|chore)\(deps(?:-dev)?\))/u`, the sweep title `/after-task-kaizen` step 5 sets | PASS |
| A12 | Behaviour 4 | The merge hook does not send the session to the runs of `main` | scripts/hooks/checks/merge-deploys-prod.core.ts:195-197 | `test the combination, and a red one is printed when the next session starts.` / `Do not follow them here.` | PASS |
| A13 | Behaviour 4 | A starting session is told of a red last finished `full-suite` or `deploy` run | scripts/install-repo-deps.sh:176 | `for workflow in full-suite deploy; do`. The block, run with a stubbed `gh` behind an in-progress newer run, printed one line per red workflow and none when both were green | PASS |
| A14 | Behaviour 5 | A tooling failure of `full-suite` is reported | .github/workflows/full-suite.yml:203 | `needs: [app, tooling, infra, pull-request-times]` | PASS |
| A15 | Behaviour 6 | Job renamed `history-and-types` | .github/workflows/ci.yml:711 | `history-and-types:`. No workflow, script or standard still names a `commitlint` job | PASS |
| A16 | Behaviour 6 | The two suites run only when a file they read changed | .github/workflows/ci.yml:761-780 | `if: ${{ !cancelled() && steps.packages.outputs.changed == 'true' }}` on both. Reads outside the two packages are `infra/shared/lib`, `apps/*/package.json`, `scripts/vitest-coverage-gate` and `scripts/vitest-cdk-outdir-teardown.js`, all in the filter with the lockfile | PASS |
| A17 | Behaviour 6 | `full-suite` still runs both on each push to `main` | .github/workflows/full-suite.yml, job `infra` | `pnpm --filter @borso/infra exec vitest run --coverage` and `pnpm --filter @borso/shared exec vitest run --coverage`, on `push: branches: [main]` with no path filter | PASS |
| A18 | Behaviour 7 | A subagent that ran `/route` itself is not told to | scripts/hooks/checks/agent-after-route.core.ts:25-30, 47 | `if (isSubagentFramed(input, world)) return PASS;`. The path it searches, `<session>/subagents/agent-<id>.jsonl`, exists in that form on this container | PASS |
| A19 | Behaviour 8 | iPhone Safari on the preview before the merge, beside CI, gap written after two refusals | .claude/skills/check-feature-success/SKILL.md:15 | `Meanwhile, run scripts/iphone.sh <steps> <folder> in the background on the same preview` … `When GitHub gives no Mac twice, write the gap under *Validation* and go on.` It precedes step 3, *Merge* | PASS |
| A20 | Who it is for, Success | Six of nine merged pull requests refused | scripts/pr/check-feature-records.ts | Replayed on `<merge>^1..<merge>` of #595, #597, #601, #609, #610, #612, #615, #616, #618: a "passing verdict" line for #595, #597, #609, #615, #616 and #618, none for the other three | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 12: "the reason on a disable comment is a claim about that line which a reader can check" | read in full | `because the only caller skips every block that is not a dict` at scripts/hooks/transcript.core.ts:20. The module is now shared, and `readBlocks` has two callers, `listToolCalls` and `shouldShowScreens`. Both skip such a block, so only the wording is false; Introduced: pre-existing, moved by this branch; Fix size: one line | FAIL (non-blocking) |
| B02 | A document says what the code does | read in full | `The newest report of each kind, per feature folder and app, must not say FAIL` at docs/standards/12-linting-and-gates.md:481 is false for technical reports, by A03; Introduced: this branch; Fix size: none once A03 is fixed | FAIL (non-blocking) |
| B03 | Standards checklist, the other bullets that reach tooling (naming, comments, file names, tests named after behaviour) | the changed `scripts/` files read in full, with `utils-pure-module` printed | no finding. The bullets on apps, screens and databases have no file here | PASS |
| B04 | Type assertions and `any` | `grep -nwE "any\|as"` on the five changed core modules | matches only in comments and one message string | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root tooling | `scripts/pre-push-passed.sh 438ad0b34c4ec8af6036e109e8da55084ad8f550` printed `knip oxlint commitlint tooling`, which stands for the tooling run | 0 | PASS |
| C02 | root tooling | `pnpm exec vitest run scripts/hooks scripts/pr`, 63 files and 1259 tests, `feature-is-finished`, `transcript`, `feature-records`, `agent-after-route` and `merge-deploys-prod` in scope | 0 | PASS |
| C03 | root tooling | `pnpm run typecheck:tooling` | 0 | PASS |
| C04 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C05 | touched workspaces | every `*.utils.ts` under `scripts/`, `infra/` and `packages/` has a sibling test | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: refused while the newest report says FAIL | `refuses a FAIL no later run answers, and names the report`, feature-records.core.test.ts:353, `toEqual([… 'a passing verdict. ${SECOND} …'])`; technical at :408, `toContain('- a passing verdict. ${TECHNICAL} ')` | PASS |
| D02 | 1: at its opening too | **structural:** `checkVerdicts` at feature-records.core.ts:171 does not depend on `isOpening` | PASS |
| D03 | 1: a later report of the same kind and folder answers it | `passes a FAIL that a later run answered with %s`, :361, `toEqual([])`; other kind or folder at :383, `expect(failures[1]).toContain(…FIRST…)` | PASS |
| D04 | 1: a PASS for one app does not answer another's FAIL, visual | `does not let the PASS of one app answer the FAIL of another in the same folder`, :399, `toContainEqual(expect.stringContaining(…FIRST…))` | PASS |
| D05 | 1: the same, technical | (none found; the case fails, see A03) | FAIL (blocking) |
| D06 | 2: stopped and told each missing step | `names each step a merged feature still lacks`, feature-is-finished.core.test.ts, `toEqual(block(NO_KAIZEN, NO_CHECK, NO_TITLE))` | PASS |
| D07 | 2: a step that was tried and refused is still missing | (none found; no test holds a `tool_result`, see A05) | FAIL (blocking) |
| D08 | 2: kaizen owed for `apps/`, `packages/shared/`, `infra/` | `owes a kaizen for %s`, `toEqual(block(NO_KAIZEN, NO_TITLE))`; `apps/` by D06 | PASS |
| D09 | 2: check owed when the spec holds a query | D06, and `asks for no success check when the spec has %s`, `toBe(PASS)` | PASS |
| D10 | 2: title owed when the merge carried a spec | `owes the title and no kaizen for tooling with a spec`, `toEqual(block(NO_TITLE))` | PASS |
| D11 | 3: once a turn | `blocks a turn once, so a step that cannot be done ends in the reply`, :206, `toEqual({ verdict: PASS, calls: [] })` | PASS |
| D12 | 3: a sweep and a dependency bump owe nothing | `owes nothing after « %s »`, :166, `toBe(PASS)` | PASS |
| D13 | 4: the merge hook sends nobody to `main` | merge-deploys-prod.core.test.ts:432 and :483, the whole notice with `Do not follow them here.` | PASS |
| D14 | 4: a red `full-suite` or `deploy` is told at the start | (none found). No test runs this block of `install-repo-deps.sh`: dropping `deploy` from the loop turns nothing red. Non-blocking because the block was run here on the four combinations and is right | FAIL (non-blocking) |
| D15 | 5: tooling failure reported | **structural:** full-suite.yml:203 | PASS |
| D16 | 6: name, condition, and `full-suite` | **structural:** ci.yml:711 and 777-780, full-suite.yml job `infra` | PASS |
| D17 | 7: the subagent's own `/route` counts | `reads the transcript of the subagent, where its own /route is written`, agent-after-route.core.test.ts:83, `toBe(PASS)`, and `refuse` when its transcript names another skill | PASS |
| D18 | 8: the iPhone step | **structural:** SKILL.md:15. The spec's *Out of scope* says it is an instruction no hook reads | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | The diff names no `*.service.ts`, `*.repository.ts` or `*.controller.ts` file and adds no module-level mutable state | `git diff --stat origin/main...HEAD` lists only `scripts/`, `.github/`, `.claude/` and `docs/`; the new module-level constants are patterns and strings | PASS |

## Blocking findings

- A03, D05 — a technical PASS that names only talos answers a technical FAIL that names pragma, because the gate reads `- App:` and technical reports carry `- Touched workspaces:`.
- A05, D07 — a kaizen start or a rename that was refused or failed counts as done, so the session ends with the step missing.

## Non-blocking findings

- A06 — `gh pr merge` without a number is not seen as a merge.
- B01 — the reason on the Stryker disable in `transcript.core.ts` says "the only caller", and there are two.
- B02 — standard 12 states the per-app rule for both kinds, which is false until A03 is fixed.
- D14 — no test covers the red `deploy` warning at session start.

## Notes

- A branch that changes only `apps/<app>/domain/` meets no records check at all, so a FAIL report does not refuse it (probed). The selection of API and site files predates this branch and standard 12 describes it. Does "changes an app" in behaviour 1 mean to include `domain/`?
- `edition-changed-by-two-organisers` (last-loop-lepin) holds a `SELECT` under `## Success figure`, which the hook does not read as *Success*, and a test asserts that a longer heading is not one. The template's heading is `### Success`. Should a Tier 1 spec written by hand be held to that exact heading?
- The 120 s target for `history-and-types` can only be read from CI runs after the merge. It was not measured here.

## Verdict: FAIL
