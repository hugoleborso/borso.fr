# Friction log of worktree-wf_6679300e-8fc-5

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 01:03] `implementation-03` tsc refused goalPoints in the literal body of api.signUpEmail although userAdditionalFields declares it as an input; the call accepts it at run time (where: packages/shared/account-handling/account-handling.adapter.ts AccountHandling type)
- [2026-12-23 01:03] `implementation-03` 10 regex mutants survived on module-level constants that the module's own tests assert, and died once the regexes sat inside the function; account-handling.adapter.test.ts imports the module after vi.resetModules (where: apps/mois-du-daron/api/src/accounts/pseudo.core.ts)
