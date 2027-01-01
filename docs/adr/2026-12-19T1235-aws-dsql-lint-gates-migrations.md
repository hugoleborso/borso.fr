# ADR-2026-12-19T1235: AWS's dsql-lint gates every migration, beside a trimmed local checker

- **Status:** accepted
- **Date:** 2026-12-19
- **Deciders:** hugoleborso
- **Tags:** shared-account-handling, data, ci

## Context

`scripts/gates/migration-sql-dsql-compat.gate.ts` checks every migration for DDL that DSQL rejects. Its header, when it was a shell script, said to delete it once AWS ships an official linter. AWS now publishes `@aws/dsql-lint` (0.2.22, MIT-0). The operator asked on 2026-12-19 for it to become the gate in this pull request. Both checkers were run on a corpus of 18 planted statements and on the 71 migrations in the repository (measured, `docs/features/meta/shared-account-handling/spec/prototype/lint-corpus/`).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | author | low | It does not: a CI gate only | n/a |
| Catches what DSQL rejects | author | high | A missed form fails a deploy | Planted corpus, each checker |
| Code we maintain | operator | medium | The header's own exit condition | Lines of local checker kept |
| No false alarm on existing migrations | author | medium | 71 migrations already run in production | Findings on the repository |

## Decision

**Both, with AWS's linter first.** `@aws/dsql-lint` runs on every migration in pre-commit and CI. Its `index_async` and `index_using` findings are muted, because the migration runner rewrites those statements when it applies them (`infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts`). They account for all 55 findings on 21 existing migrations. The local script keeps only what AWS's linter passes and our deploys failed on: `jsonb`, `DROP COLUMN`, `ALTER COLUMN … NOT NULL` or `DEFAULT`, and partial indexes. It gains a vitest suite built from the corpus.

## Consequences

- `+` AWS's linter catches array columns, `SERIAL`, triggers and temporary tables, which ours missed. It caught Better Auth's `text[]` columns in this very change.
- `+` The local script shrinks to the checks AWS has not caught up with, and a test suite holds them.
- `-` Two checkers to keep in step. Each `@aws/dsql-lint` upgrade must re-run the corpus, to drop local checks AWS now covers.
- `-` AWS's linter passes forms DSQL rejected on our own deploys, the latest in June 2026. Either DSQL changed since or the linter is behind. Which one is unknown, so the local check stays.
- `~` A new npm dev dependency at the root.

## Alternatives considered

### Option A — AWS linter first, trimmed local checker (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*.
- **Strengths:** widest coverage on the corpus; less local code.
- **Costs:** two tools.
- **Rationale:** the only option that catches every planted form either tool knows.

### Option B — AWS linter alone (rejected)

- **Raised by:** author
- **Summary:** delete the local script, as its header said.
- **Strengths:** no local checker at all.
- **Costs:** passes `jsonb`, `DROP COLUMN`, `DROP NOT NULL`, `SET DEFAULT` and partial indexes (measured).
- **Rejection rationale:** loses on catches what DSQL rejects; `jsonb` failed a production deploy on 2026-06-05.

### Option C — Keep the local checker alone (rejected)

- **Raised by:** author
- **Summary:** no change.
- **Strengths:** nothing to adopt.
- **Costs:** misses array columns, `SERIAL`, triggers, temporary tables (measured).
- **Rejection rationale:** it missed Better Auth's array columns in this change.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ no | ✓ no | ✓ no |
| Catches what DSQL rejects | ✓ union of both | ✗ misses 5 known forms | ✗ misses 4 forms |
| Code we maintain | ✓ trimmed script | ✓ none | ✗ whole script |
| No false alarm on existing migrations | ✓ two rules muted | ✗ 55 findings | ✓ none |

## Implementation pointers

- Spec: `docs/features/meta/shared-account-handling/spec/spec.md`
- Plan: `docs/features/meta/shared-account-handling/plan/plan.md`
- Commit: stamped by /after-task-kaizen on merge
- Files: `scripts/gates/migration-sql-dsql-compat.gate.ts`, the pre-commit and CI steps that call it
- Related ADRs: none
