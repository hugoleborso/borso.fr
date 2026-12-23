# Friction log of worktree-wf_6679300e-8fc-11

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 09:23] `implementation-09` codeExpiresIn sets both the authorization code lifetime and the exp of the signed consent query; pragma passes 60 s, so its consent page address is valid for 60 s while the mois-du-daron plan says 10 minutes (where: node_modules/@better-auth/oauth-provider signParams, apps/pragma/api/src/oauth/oauth-server.core.ts)
- [2026-12-23 09:23] `implementation-09` 53 mutants of the oauth modules survived; 1 was left once this test, which calls vi.resetModules, stopped loading them and oauth-server.core.test.ts stopped building its subject at file level (where: apps/mois-du-daron/api/src/accounts/account-handling.adapter.test.ts)
