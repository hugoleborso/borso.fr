---
status: done
summary: A member declares a success in January with or without a photo, it counts at once within the limit of the task, and one admin refuses it with a reason only its author and the admins read.
artifacts:
  - apps/mois-des-darons/api/src/successes/
  - apps/mois-des-darons/api/src/database/migrations/0002_successes.sql
  - apps/mois-des-darons/domain/task-limit.core.ts
  - apps/mois-des-darons/domain/paris-calendar.core.ts
  - apps/mois-des-darons/test/competition-utils.ts
  - apps/mois-des-darons/VOCABULARY.md
---

## For the next slices

- `SuccessView` in `api/src/successes/success-view.core.ts` is the only shape of a success in an answer. `proof` is what the reader may see (`none`, `visible`, `admins-only`). `isProofAdminsOnly` says the author kept it private, so an admin who sees it knows. `refusalReason` is absent for everyone but the author and the admins, even on a refused success.
- `listSuccesses(reading)`, `declareSuccess(declaration, reading)` and `refuseSuccess(id, reason, reading)` are in `successes.service.ts`. `refuseSuccess` does not check the admin right, the router does. A tool of slice 10 calls `assertIsAdmin` first.
- Slice 7 counts the rows of `success` where `refused_at` is null.
- C'est fait greys out a task whose limit is reached. No route says it. `isLimitReached(limit, validDeclarations, now)` in `domain/task-limit.core.ts` decides it from the member's own valid successes of `GET /api/successes` and the `now` of `GET /api/me`. The tool "what can I still do today" uses the same function.
- `isProofAdminsOnly` is required in the body of a declaration. Without a photo it is stored as false.
- `test/competition-utils.ts` gives `adoptTask`, `declareSuccess`, `readSuccesses`, and `askDeclaration`, `askRefusal` for a refusal.
- No test yet lists every write route from the app and calls it after the end, as the plan's row on refusing after 31 January asks. Each write route of slices 3 to 6 has its own test after the end. The list is complete only once slices 8 to 10 have added theirs.

## Choices, for the pull request

- An admin may refuse their own success. The spec sets no rule.
- The photo of a refused success stays readable by the same people as before.
- The name of the admin who refused is stored and shown to nobody, because the spec does not ask for it.
- A success is left out of the feed when its task has no value at the instant of the reader. This happens only on a test clock moved back before the vote closed.
- A second admin who refuses the same success gets `success-already-refused`, and the first reason stays.

## Checks

The 48 core tests and the 83 back-end tests the change touches pass on Postgres. No mutant survives in the six pure files changed. Replacing the `member_task` upsert with `DO NOTHING` makes a simultaneous declaration test fail, so that test guards the race. Lint, format, types and the commit checks pass. DSQL and S3 were not called.
