# Technical validation — Lessons from PR #562

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-562
- Base: 7843a743a1c35b68b64450f1aee0ae502dc14772
- Run at: 2026-12-23T08:59:27Z
- Round: 1
- Reviewed: bdd4ec38bedcdd2e9df33a895c6ddff09ebb2631
- Touched workspaces: @borso/shared, @borso-app/archipel, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/pragma, @borso-app/skull-king, @borso-app/talos, root tooling (`scripts/`)

0 use cases routed to /visual-validation; out of scope for this report. The spec is in the short form, so categories A and D follow its *Behaviour* bullets. The branch holds a merge of `main` (7ff778548); `git log --first-parent --no-merges` gives the same code files as the diff, so nothing the merge brought is graded here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Data shape | `packages/shared/observability/` holds the three functions, moved with their tests | packages/shared/package.json:24 | `"./observability/thrown-value": "./observability/thrown-value.core.ts"`, and the same for `failed-query` and `database-span`. Git reports the last two and their tests as 100% renames from Last Loop Lépin | PASS |
| A02 | Data shape | Each application keeps its own wide event and Sentry start | apps/*/api/src/helpers/observability/{wide-event.core,error-reporting.adapter}.ts | The seven pairs of files remain; only the description and the redactions are imported | PASS |
| A03 | B1 | No parameter in the wide event of any API | apps/archipel/api/src/helpers/observability/wide-event.core.ts:53, same call in the six others | `const description = describeThrownValue(thrown);`. Probe: `buildFailureFields(new DrizzleQueryError('select $1', ['s3cret'], cause))` run on all seven modules, none of the outputs holds `s3cret` | PASS |
| A04 | B1 | `error.message` holds the driver's facts and the statement; `error.stack` keeps its frames | packages/shared/observability/failed-query.core.ts:62 | Same probe, all seven: `PostgresError code=22P02, in: select $1`, with a frame line after the first line of the stack | PASS |
| A05 | B2 | Sentry gets the same description from every API with a database | apps/{archipel,banana-rush,borsouvertures,last-loop-lepin,pragma,skull-king}/api/src/helpers/observability/error-reporting.adapter.ts | `beforeSend: redactFailedQuery,`. `grep -L beforeSend:` over the seven adapters prints no file. All eight workspaces resolve one `drizzle-orm@0.45.4` directory, so `instanceof DrizzleQueryError` holds across the package border | PASS |
| A06 | B3 | Talos sends no request, user, breadcrumb or extra field | apps/talos/api/src/helpers/observability/error-reporting.adapter.ts:92 | `beforeSend: (event, hint) => redactFailedQuery(withoutPrivateContent(event), hint),` | PASS |
| A07 | B4 | The five applications' database spans lose `sentry.status.message` | packages/shared/observability/database-span.core.ts:20 | `'sentry.status.message',` in `ATTRIBUTES_QUOTING_THE_QUERY`; each of the five passes `beforeSendSpan: redactDatabaseSpan` from the shared module | PASS |
| A08 | B5 | Any other error is described as before | packages/shared/observability/thrown-value.core.ts:18 | `return { type: thrown.name, message: thrown.message, stack: thrown.stack };`, the deleted line. Probe on the seven modules: `TypeError`, `plain`, original stack | PASS |
| A09 | B6 | A late account read does not undo a sign-out | apps/archipel/site/src/lib/account/account.queries.ts:60 | `await queryClient.cancelQueries({ queryKey: accountKeys.me() });` before `setQueryData`; every caller passes the function as `onSuccess`, which TanStack awaits | PASS |
| A10 | B7 | `screens-shown` ignores a screen `main` removed, blocks one the branch removed | scripts/hooks/checks/screens-shown.core.ts:152 | `return after !== onMain && !isCommentOnlyEdit(path, before, after);` | PASS |
| A11 | B8 | Both templates' briefs pass the hook | .claude/skills/technical-validation/template.md:28, .claude/skills/visual-validation/template.md:26 | `writes to that branch's log.`, the end of the sentence `describeBase` composes | PASS |
| A12 | Goal, inventory rows 11, 13, 14 | The three document fixes the inventory calls "this sweep" are present | .claude/agents/visual-validator.md:67; technical-validation/template.md:18; technical-validation/SKILL.md:16 | `A line on what a server sends, stores or logs … gets no row in any spec form`; `the merge base, or on a revision after a last round, the SHA that round reviewed`; `then run \`pnpm exec tsx scripts/pr/check-feature-records.ts\`` | PASS |
| A13 | Goal, inventory row 18 | The dashed-DSN lesson is in the knowledge entry | docs/knowledge/sentry-11-tracing-is-not-what-sentry-8-tracing-was.md | `A made-up DSN can switch the SDK off in silence.` and the trigger `'Invalid Sentry Dsn'` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed ts, tsx and js files>` | exit 0, no output | PASS |
| B02 | Type assertions and `any` | `grep -nP` for `any` and `as` on the changed files | Only `expect.any(Function)`, `import * as` and prose in test titles | PASS |
| B03 | Typecheck, knip, shared-package admission | `pnpm typecheck`, `pnpm exec knip`, `check-shared-package-admission.ts` | exit 0 for each | PASS |
| B04 | Standards checklist (every `reviewer` bullet) | Read in full: the shared `observability/` modules, `account.queries.ts` as far as its account mutations, Talos's `error-reporting.adapter.ts` and the two hook checks. The other application files change imports, one option line or a deleted function, and only those hunks were read. No `VOCABULARY.md` or `INVARIANTS.md` changed | No finding in what was read | PASS |
| B05 | A decision record points at files that exist | `grep -rn database-span.core docs/adr` | `` Files: `apps/*/api/src/helpers/observability/database-span.core.ts` `` at docs/adr/2026-11-12T0008-api-lambdas-bundle-with-sentrys-esbuild-plugin.md:104 matches no file now that the branch moved the last copy to `packages/shared/observability/`. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

`<base>` is 7843a743a1c35b68b64450f1aee0ae502dc14772.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | the seven applications | `pnpm --filter <pkg> run test:core --changed <base> --coverage --reporter=verbose` | 0 each. Tests: archipel 108, banana-rush 52, borsouvertures 51, last-loop-lepin 68, pragma 111, skull-king 52, talos 69. Each names its `error-reporting.adapter.test.ts`, and archipel its `AccountScreen.test.tsx` | PASS |
| C02 | the seven applications | `pnpm --filter <pkg> run test:e2e --changed <base> --reporter=verbose` | 0 each. Tests: archipel 145, banana-rush 54, borsouvertures 34, last-loop-lepin 383, pragma 612, skull-king 77, talos 240 | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose`, then without `--changed` | 0, 25 tests in the three `observability/` files; 0, 186 tests | PASS |
| C04 | root tooling | `pnpm exec vitest run scripts/hooks/checks/screens-shown.core.test.ts scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose` | 0, 52 tests | PASS |
| C05 | @borso/shared and the seven applications | `scripts/mutate-changed.sh <base> <workspace path>` | 0 each, score 100 | PASS |
| C06 | root tooling | `scripts/mutate-changed.sh <base> scripts/hooks` | 1, before grading any mutant. `accepts the brief that the template of technical-validation gives to copy` fails with `ENOENT … /sandbox-L49ynr/.claude/skills/technical-validation/template.md`. The new test reads `.claude/`, which stryker.shared.js:25 leaves out of the sandbox: `const SANDBOX_EXCLUSIONS = ['.claude/**', 'docs/**'];`. The `mutation` job of `ci.yml` runs the same script | FAIL (blocking) |
| C07 | root tooling | `pnpm exec stryker run --mutate scripts/hooks/checks/screens-shown.core.ts,scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts`, with the test of C06 skipped | 1, score 98.33: six mutants survive in `screens-shown.core.ts` (list under the table). The base version of the file and its test scores 100, so this branch introduced them | FAIL (blocking) |
| C08 | lockfile | `pnpm-lock.yaml` adds `@sentry/aws-serverless` to the dev dependencies of `packages/shared` only | No application's resolved dependencies moved, so no full core run is owed beyond C03 | PASS |
| C09 | `*.utils.ts` siblings | `find` for a `.utils.ts` with no `.utils.test.ts` in the touched workspaces | The search prints no file | PASS |

Survivors of C07, each a change to `screens-shown.core.ts` that no test notices:

- 135:7, the condition `!PUSH.test(inputs) || SCREENSHOTS_TAKEN.test(inputs)` becomes `false`.
- 135:7, its `||` becomes `&&`.
- 137:7, `branch === null` becomes `false`.
- 147:11, `!SITE_SOURCE.test(path) || NOT_A_SCREEN.test(path)` takes `&&`.
- 150:16, `shown.status === 0` becomes `true`.
- 172:10, `branch.status === 0` becomes `true`.

Read from the tests: the cases that expect a pass, such as `lets a push end that touched no site source, or has not two upstream moves`, give no `shown` content. With the old line a file absent from `main` blocked, so those cases passed only thanks to the guard they name. Now `after` and `onMain` are both `null`, the last line passes them by itself, and the guards are no longer tested. Example: under the 147:11 mutant a push that changes only the content of `apps/a/site/src/x.test.tsx` would be blocked, and the suite stays green.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1, no parameter in the message or the stack, shared function | `describes a failed query by its statement, with no parameter in its message or its stack` at packages/shared/observability/thrown-value.core.test.ts:21; `expect(described.stack).not.toContain('secret');` | PASS |
| D02 | B1, driver's facts and statement in the message | `keeps the statement and the facts the driver names, and none of its values` in packages/shared/observability/failed-query.core.test.ts; `` message: `${DRIVER_FACTS}, in: ${STATEMENT}` `` | PASS |
| D03 | B1, the stack keeps its frames | `keeps the frames under the new message` in the same file; `'FailedQuery: refused\n    at rows.repository.ts:12\n    at app.ts:3'` | PASS |
| D04 | B1, "in the wide event of **any** API" | Last Loop Lépin only: `records a failed query with the facts its driver names and no parameter, whatever threw it` in its wide-event.adapter.test.ts. The six others test `buildFailureFields` on a `TypeError` and on `42`. Failing case: in Archipel's wide-event.core.ts, write `thrown.message` in `error.message` instead of `description.message`; the parameters are back in the logs and its 73 observability tests pass (run). The code is right today (A03), hence non-blocking | FAIL (non-blocking) |
| D05 | B2, Sentry gets that description and no parameter | `reports one exception with the frames of the failed query, and drops its cause` in failed-query.core.test.ts; wiring asserted by `beforeSend: redactFailedQuery,` in six adapters' tests (archipel :82, banana-rush :79, borsouvertures :78, last-loop-lepin :75, pragma :81, skull-king :79) | PASS |
| D06 | B2 for Talos | `sends a failed query with neither its parameters nor the request that carried them` in apps/talos/api/src/helpers/observability/error-reporting.adapter.test.ts; `value: 'no driver error, in: select $1'` | PASS |
| D07 | B3, no request, user, breadcrumb or extra | `drops the request, the user, the breadcrumbs and the extra data, and keeps the failure` at apps/talos/domain/error-reporting.core.test.ts:71, and D06's `toStrictEqual`, which fails if the adapter stops calling it | PASS |
| D08 | B4, no `sentry.status.message` | `drops the driver message of a failed query, which can quote a parameter, and keeps its code` at packages/shared/observability/database-span.core.test.ts:58, and `beforeSendSpan: redactDatabaseSpan` asserted in the five adapters' tests | PASS |
| D09 | B5, another error described as before | `names an error after its class and keeps its message and stack` at packages/shared/observability/thrown-value.core.test.ts:12, and `marks the event failed and carries the error type, message and stack` in each application's wide-event.core.test.ts | PASS |
| D10 | B6, a sign-out stays a sign-out | `stays signed out when an account read begun before the sign-out answers after it` at apps/archipel/site/src/components/organisms/account/AccountScreen.test.tsx:356; `expect(screen.queryByRole('button', { name: translate('profile.signOut') })).toBeNull();`. Probe: it fails without the `cancelQueries` line | PASS |
| D11 | B7, a screen `main` removed passes | `lets a push end whose screen change only came from merging main` in screens-shown.core.test.ts, case `deletedOnMain`. Probe: it fails with the old condition | PASS |
| D12 | B7, a screen the branch removed blocks | `blocks a screen change main does not hold, and a screen the branch deleted` in the same file; `reason: PUSH_REASON` for `deleted` | PASS |
| D13 | B8, both templates pass | `accepts the brief that the template of %s gives to copy` at scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts:98; `.toBe(PASS)`. Probe: it fails with the longer sentence back in the visual template. It cannot run under Stryker, see C06 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Does the diff add or change one? | The only changed `*.service.ts`, `*.repository.ts` or `*.controller.ts` are the two `notifications.service.ts` (last-loop-lepin, pragma), one import line each: `import { describeThrownValue } from '@borso/shared/observability/thrown-value';`. `grep` for `insert(`, `update(`, `delete(`, `onConflict`, `transaction(` in both prints nothing | PASS |
| E02 | Per-process state | Module-level variables | `grep -nE '^let \|= new (Map\|Set)'` on `packages/shared/observability/*.core.ts` prints nothing; the one `Set`, `ATTRIBUTES_QUOTING_THE_QUERY`, is a read-only constant | PASS |

## Blocking findings

- C06 — the new template test reads `.claude/`, absent from Stryker's sandbox, so `mutate-changed.sh` exits 1 and the `mutation` CI job would fail.
- C07 — six mutants of `screens-shown.core.ts` survive since the condition lost its first half; the base scored 100.

## Non-blocking findings

- B05 — ADR 2026-11-12T0008 line 104 names `database-span.core.ts` paths that no longer exist.
- D04 — six of the seven APIs have no test that their wide event redacts a failed query.

## Notes

- `check-feature-records.ts` also reports a missing visual-validation report for Archipel, whose site changed (`account.queries.ts`). It was expected at this stage, and the pull request needs that report.
- ADR-2026-11-11T1318 line 67 still says each application follows the wide-event shape "with its own copy, because apps do not import each other". The shape is still copied, but the description of a thrown value is now shared. Does that record need a word on it?

## Verdict: FAIL
