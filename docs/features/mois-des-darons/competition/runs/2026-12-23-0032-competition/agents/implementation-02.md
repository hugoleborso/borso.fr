---
status: done
summary: The domain rules are written and tested, but only the types and the task status are in the tree. The phase, input bounds, calendar and limit modules wait as two patches, because the commit gate refuses a pure module with no caller.
artifacts:
  - apps/mois-des-darons/domain/competition.types.ts
  - apps/mois-des-darons/domain/task-status.core.ts
  - docs/features/mois-des-darons/competition/runs/2026-12-23-0032-competition/agents/implementation-02-phase.patch
  - docs/features/mois-des-darons/competition/runs/2026-12-23-0032-competition/agents/implementation-02-limit.patch
---

## Apply the two patches, in this order

Run `git apply <patch>` from the repository root, commit it with the code that calls the modules, and delete the patch in the same commit.

| Slice | Patch | Holds |
|---|---|---|
| 3 | `implementation-02-phase.patch` | `competition-phase.core.ts` (`selectPhase`, the two instants), `input-bounds.core.ts` (`INPUT_BOUNDS`), their tests, the Competition invariant |
| 6 | `implementation-02-limit.patch` | `task-limit.core.ts` (`selectPeriodKey`), `paris-calendar.core.ts`, their tests, the Limit invariant |

`scripts/check-pure-modules-have-callers.sh` refuses `competition-phase`, `input-bounds` and `task-limit` until something other than a test imports them. `docs/adding-a-fullstack-app.md` keeps its allowlist for modules only a test will ever call, so it was not used, and the hook was not skipped.

`task-status.core.ts` has no caller either until slice 5. The gate let it through, and pragma has an imported file of the same name. The script matches file names, not paths.

## For the next slices

- `assertCompetitionIsOpen` is not written. It throws `CompetitionRefusalError`, which lives in `api/`, so it belongs to the first slice with a write service.
- `selectPeriodKey` gives `null` for an unlimited task. Two instants with the same key share a period.
- `decideTaskStatus` answers `no-points-vote` for one refusal alone, and `refused` only from the second refusal.

## Choices, for the pull request

- The spec sets no text length. A task title holds 80 characters, its detail 500, the reason of a refusal 280.
- `paris-calendar.core.ts` follows pragma's `domain/paris-day.core.ts`, not the `paris-time.core.ts` the plan names. It writes a day as text, which is what a period key needs.

## Checks

With both patches applied: lint, format, types and glossary checks pass, coverage is 100% on every gated file, and no mutant survives in `domain/`. On the committed tree: the 12 changed core tests pass, and no back-end test is affected.
