# Friction log of worktree-wf_6679300e-8fc-2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 00:42] `technical-conception-01` The table lists no README.md hero alt text, which scripts/check-app-registration.sh fails on, and no <APP>_SENTRY_DSN line of deploy.yml and preview.yml, which archipel has (where: docs/adding-a-fullstack-app.md, table 'What has to learn the application's name')
- [2026-12-23 00:42] `technical-conception-01` console.log of a passing test printed nothing in the terminal, so the probe had to write to a file (where: apps/archipel, vitest run --project back-e2e)
