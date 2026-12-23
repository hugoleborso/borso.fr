# Friction log of claude/gracious-hamilton-oxawpy

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 00:13] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; mkdir -p docs/features/last-loop-lepin/forgotten-password/spec; cat > docs/f … de/session_01K69KnC6A49yRKnz2ZbhCdk" 2>&1 | tail -20; git status -sb | head -5; git log --oneline -1)
- [2026-12-23 00:13] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-23 00:44] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash set -e python3 - <<'E' import re p='apps/last-loop-lepin/api/src/auth/password-account.repository.ts …  apply --index $P git log --oneline -3; git status -sb | head -2; git diff --cached --stat | tail -1)
- [2026-12-23 00:49] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-23 00:54] `visual-validator` behaviours 15 and 16 (SES refusal, sender address) had no browser action: the recorded e-mail holds to, subject and text only (where: http://localhost:3001 account e-mails)
- [2026-12-23 00:54] `visual-validator` answered 'none match name', names seen were uppercase 'SE CONNECTER' while textContent is 'Se connecter' (where: agent-browser find role button click --name 'Se connecter' --exact)
- [2026-12-23 00:58] `technical-validator` a failed Drizzle query puts its bound parameters, a reset token among them, in error.message of the wide event (where: docs/standards/04-backend-architecture.md, apps/last-loop-lepin/api/src/helpers/observability/wide-event.core.ts:60)
- [2026-12-23 01:00] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-23 01:02] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash mkdir -p /tmp/claude-0/s/331458208493/scratchpad/fix-round-1; cd apps/last-loop-lepin cat > api/src/ … obe1.txt 2>&1; cut -c1-900 /tmp/claude-0/s/331458208493/scratchpad/fix-round-1/probe1.txt | head -80)
- [2026-12-23 01:19] `fix-round-1` a DSN whose public key holds a dash is refused by the real Sentry SDK with 'Invalid Sentry Dsn' and the transport stays disabled, with no failure in the test that used it (where: apps/last-loop-lepin/api/src/helpers/observability/error-reporting.adapter.test.ts DSN)
- [2026-12-23 01:19] `fix-round-1` three module constants survived though failed-query.core.test.ts asserts them, because wide-event.adapter.test.ts re-imports the module (where: stryker run -m failed-query.core.ts)
- [2026-12-23 01:19] `fix-round-1` Postgres refuses the null byte, so a mangled link would answer 500 rather than reset-link-expired (where: POST /api/auth/password/reset with a token holding a null byte)
- [2026-12-23 01:26] `technical-validator` console.log lines of a passing test under vitest run --project core did not appear in the output, so a probe had to fail an assertion to print a value (where: apps/last-loop-lepin/site/src/routes/AccountPage.test.tsx)
- [2026-12-23 01:28] `visual-validator` the recorded e-mail has to, subject and text and no sender, so the sender row of the spec could not be read on the dev server (where: GET /api/dev/account-emails)
- [2026-12-23 01:28] `visual-validator` the dev server has no way to make an e-mail refused nor to show what Sentry receives, so the row needed a second API with local stand-ins for SES and Sentry (where: http://localhost:5173, behaviour 15 of last-loop-lepin/forgotten-password)
- [2026-12-23 01:32] `technical-validator` a brief marked round 1 names a base inside the branch, after two earlier rounds, so its diff is one commit while its spec is the whole feature (where: technical-validation brief, base_ref 7b897ff82)
- [2026-12-23 01:39] `visual-validator` The sender address of a deployed stage shows on no local screen or request; it was read from the output of cdk synth (where: spec.md behaviour 16)
