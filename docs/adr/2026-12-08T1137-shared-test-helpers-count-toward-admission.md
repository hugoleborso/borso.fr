# ADR-2026-12-08T1137: A shared test helper counts toward admission to the shared package

- **Status:** proposed
- **Date:** 2026-12-08
- **Deciders:** hugoleborso
- **Tags:** meta, architecture, testing

## Context

ADR-2026-11-29T1315 admits a module to `packages/shared` once two apps import
it "outside their tests". The gate read that through `isTestFile`, which also
matches every file under `apps/<app>/test/`. The Postgres lock-waiter helper
of the race tests lives in those folders. It was copied into a fifth app by
PR #464 (`apps/talos/test/database-utils.ts`, its friction log line from
`fix-r1`). Its move to `@borso/shared` failed the gate with "imported by no
app", though five apps import it (measured this session). The operator chose
on 2026-12-08 to count test helpers.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A test helper never ships | No site or API file changes; `scripts/pr/deploy-fanout.ts` prints no app |
| A fix lands once | author | high | The copies already diverged: pragma, last-loop-lepin and talos each hold a different version | `grep -rln 'pg_stat_activity' apps/*/test` finds none |
| Code shared is code at least two places use | operator | high | The original ADR's guard against single-use code | The gate still refuses a module only one app imports, and still ignores `*.test.ts` files |

## Decision

**Count imports from an app's shared test helpers, ignore only `*.test.ts`
files.** `selectUnderusedModules` filters with `TEST_FILE_PATTERN` instead of
`isTestFile`. A helper two apps' test folders import is shared code by the
first ADR's own reason, so it enters the package like any other module.

## Consequences

- `+` The lock-waiter helper exists once, in `@borso/shared/persistence/database/lock-waiters`, at 100% coverage and mutation.
- `+` The next race test imports it instead of copying it.
- `-` The shared package now holds test-only code. Its export is never imported by a site, so no bundle carries it.
- `~` A module imported only from `*.test.ts` files of two apps is still refused, because those files test one app's code.

## Alternatives considered

### Option A — Count test helpers (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*.
- **Strengths:**
  - One copy of the helper.
  - The single-use guard holds.
- **Costs:**
  - A one-line change to the gate and one added test.
- **Rationale:** it keeps the first ADR's reason and removes the exception that let copies grow.

### Option B — Keep the rule (rejected)

- **Raised by:** author
- **Summary:** the helper stays copied in each app.
- **Strengths:** no change to the gate.
- **Costs:** each fix to the helper lands in one app only.
- **Rejection rationale:** loses on "a fix lands once", which is the reason the shared package exists.

## Scores

|             | Option A | Option B |
|---|---|---|
| Does it change the app for its users | ✓ test code only | ✓ nothing changes |
| A fix lands once | ✓ one copy | ✗ five copies |
| Code shared is code at least two places use | ✓ still refused below two apps | ✓ unchanged |

## Implementation pointers

- Spec: none, a kaizen of PR #464
- Plan: `docs/features/meta/lessons-from-pr-464/inventory.md`, row 25
- Commit: stamped by /after-task-kaizen on merge
- Files: `scripts/quality/shared-package-admission.core.ts`, `packages/shared/persistence/database/lock-waiters.test-utils.ts`
- Related ADRs: ADR-2026-11-29T1315, amended by this one
