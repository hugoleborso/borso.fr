# Technical validation — Lessons from PR #562

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-562
- Base: 7843a743a1c35b68b64450f1aee0ae502dc14772
- Run at: 2026-12-23T09:21:09Z
- Round: 2
- Reviewed: 6cbcc4bd88f961c41a240a6adf9a5394140137b8
- Touched workspaces: @borso/shared, @borso-app/archipel, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, root tooling (`scripts/`)

0 use cases routed to /visual-validation; out of scope for this report. This round reads `git diff bdd4ec38bedcdd2e9df33a895c6ddff09ebb2631..HEAD`, one commit, 6cbcc4bd8. That commit rewrites behaviour 8 of the spec and moves `buildFailureFields` to the shared package, so behaviours 1, 5 and 8 get new rows. The commit message dismisses no round-1 finding.

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C06, the hook's test read `.claude/`, absent from the mutation sandbox | `6cbcc4bd8` removes that test and its `readFileSync`. `scripts/mutate-changed.sh 7843a743a1c35b68b64450f1aee0ae502dc14772 scripts/hooks` exits 0 | PASS |
| R02 | C07, six surviving mutants in `screens-shown.core.ts` | `6cbcc4bd8` scripts/hooks/checks/screens-shown.core.test.ts:71, `` if (options.shown === undefined) return { ...OK, stdout: `at('${revisionAndPath}');\n` }; ``, and the new case at :356. Same command: 2 files, 366 mutants killed, 0 survived, score 100 | PASS |
| R03 | B05, a decision record named moved files | `6cbcc4bd8` docs/adr/2026-11-12T0008-api-lambdas-bundle-with-sentrys-esbuild-plugin.md:104, `` Files: `packages/shared/observability/database-span.core.ts` ``, which exists | PASS |
| R04 | D04, six of seven APIs had no test that their wide event redacts a failed query | `6cbcc4bd8` deletes the seven copies of `buildFailureFields`. Each application's only use of the thrown value in its wide event is the shared call, at its wide-event.core.ts (`buildFailureFields(ending.failure)`) and wide-event.adapter.ts (`buildFailureFields(error)`). See D01 | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | No parameter of a failed query in the wide event of any API | packages/shared/observability/thrown-value.core.ts:24 | `const { type, message, stack } = describeThrownValue(thrown);`. Probe: `buildFailureFields(new DrizzleQueryError('select $1', ['s3cret'], new Error('bad s3cret')))` gives no field holding `s3cret` | PASS |
| A02 | B5 | Any other error is described as before | packages/shared/observability/thrown-value.core.ts:26 | `outcome: 'failed',` and the same three `error.*` keys as the deleted copies, with `error.stack` left out when there is none | PASS |
| A03 | B8 | The briefs of the two validation templates pass | scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts:38 | Probe: both `template.md` files with `{{branch}}` filled, run through the hook, answer `pass` | PASS |
| A04 | B8 | A brief that lacks the reset or the advice is refused | same file:42 | `...(prompt.includes(GUARD_ADVICE) ? [] : [GUARD_RULE]),`. Probe: a brief with only one of the two answers `refuse` | PASS |
| A05 | B8 | A brief that carries both is accepted "whatever the words around them" | same file:39 | `` !prompt.includes(`\`${composeReset(branch)}\``) `` needs a backtick on each side of the reset, and `GUARD_ADVICE` is one exact phrase with a capital. Failing cases, run on branch `claude/feature`: the reset alone in a fenced `bash` block, followed by "Run each git command alone on its line.", is refused; so is the reset in backticks followed by ", and run each git command alone on its line". Non-blocking because the refusal prints the exact line to append, so the cost is one more call | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed ts files>` | exit 0 | PASS |
| B02 | Type assertions and `any` | `grep -nP` for `any` and `as` on the changed files | Only prose in test titles and in one message | PASS |
| B03 | Typecheck, knip, shared-package admission, feature records | `pnpm typecheck`, `pnpm exec knip`, `check-shared-package-admission.ts`, `check-feature-records.ts` | exit 0 for each | PASS |
| B04 | Standards checklist (every `reviewer` bullet) | Read in full: `thrown-value.core.ts` and `worktree-agent-starts-on-branch.core.ts`. In the seven applications, only the changed hunks, an import and a deleted function | No finding | PASS |

## C. Tests pass

`<reviewed-sha>` is bdd4ec38bedcdd2e9df33a895c6ddff09ebb2631.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the seven applications | `pnpm --filter <pkg> run test:core --changed <reviewed-sha> --coverage --reporter=verbose` | 0 each. Tests: archipel 53, banana-rush 38, borsouvertures 38, last-loop-lepin 53, pragma 94, skull-king 38, talos 52. Each log names the application's `wide-event.adapter.test.ts` | PASS |
| C02 | the seven applications | `pnpm --filter <pkg> run test:e2e --changed <reviewed-sha> --reporter=verbose` | 0 each. Tests: archipel 143, banana-rush 52, borsouvertures 30, last-loop-lepin 379, pragma 608, skull-king 75, talos 238 | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <reviewed-sha> --coverage --reporter=verbose` | 0, 5 tests, all in `observability/thrown-value.core.test.ts` | PASS |
| C04 | root tooling | `pnpm exec vitest run scripts/hooks/checks/screens-shown.core.test.ts scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose` | 0, 53 tests | PASS |
| C05 | root tooling | `scripts/mutate-changed.sh 7843a743a1c35b68b64450f1aee0ae502dc14772 scripts/hooks` | 0, score 100 | PASS |
| C06 | @borso/shared and the seven applications | `scripts/mutate-changed.sh <reviewed-sha> packages/shared`, then `apps` | 0 each, score 100 in all eight | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1, no parameter in the wide event of any API | **structural:** `const { type, message, stack } = describeThrownValue(thrown);` at packages/shared/observability/thrown-value.core.ts:24 is the one source of the error fields. `describeThrownValue` is covered by `describes a failed query by its statement, with no parameter in its message or its stack` in thrown-value.core.test.ts, `expect(described.stack).not.toContain('secret');` | PASS |
| D02 | B5, another error described as before | `marks the event failed and carries the error type, message and stack` at packages/shared/observability/thrown-value.core.test.ts:44; `'error.message': 'cannot read the row',`. Each application still asserts the same text in its `wide-event.core.test.ts` | PASS |
| D03 | B8, other words around the reset and the advice | `accepts a brief that gives the reset and the guard advice in other words` at scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts:97; `.toBe(PASS)`. Probe: it fails with the comparison to the whole sentence back. It covers one wording, not the cases of A05 | PASS |
| D04 | B8, a brief that lacks the reset is refused | `refuses a brief that names the branch without the reset line`, and `refuses a brief that resets onto a branch whose name only begins the same`, in the same file; `` lines: [...PREAMBLE, `${TAG} ${describeBase('claude/feature')}`] `` | PASS |
| D05 | B8, a brief that lacks the advice is refused | `asks only for the guard rule when the session is on main or on no branch` in the same file; `toMatchObject({ lines: guardOnly })` | PASS |
| D06 | B8, the briefs of the two templates pass | (none found) The test that read them was removed to fix round-1 C06. Failing case, run: delete the reset line of `.claude/skills/visual-validation/template.md`; the 120 tests of the five `scripts/` test files that mention visual-validation stay green, and a brief copied from the template would be refused. The templates are right today (A03), hence non-blocking | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and per-process state | Does this round's diff add or change one? | `--stat` of the commit lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The changed source adds one module-level value, `const GUARD_ADVICE = 'Run each git command alone on its line';`, a constant string | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — the hook still refuses a brief whose reset sits in a fenced block or whose advice begins in lower case, where the spec says "whatever the words around them".
- D06 — no test covers the spec's claim that the two templates' briefs pass the hook.

## Notes

- The spec's *Data shape* names three shared functions. The branch now shares a fourth, `buildFailureFields`, so that sentence is incomplete.
- `.claude/workflows/feature-pipeline.js:230` words the advice as "Run each git command alone in its Bash call", which the hook would not recognise. Does the hook ever read the prompts a workflow sends? This was not tested.

## Verdict: PASS
