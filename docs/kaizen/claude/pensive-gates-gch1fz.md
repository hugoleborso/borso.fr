# Friction log of claude/pensive-gates-gch1fz

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 23:32] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-22 23:32] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-22 23:32] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-22 23:32] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-22 23:33] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-22 23:33] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-22 23:33] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-22 23:33] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; gh api repos/hugoleborso/borso.fr/actions/jobs/157824553220/logs | grep -v " … ode/session_01K69KnC6hHgba1Eqfb1xe3d" 2>&1 | tail -5; git status -sb | head -5; git log --oneline -1)
- [2026-12-22 23:35] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/borsouvertures; cat vitest.mutation.config.ts | head -40; (time npx stryker run --mutate sit … testtime/stryker.log; grep -A6 Survived /tmp/claude-0/s/549476486693/scratchpad/testtime/stryker.log)
- [2026-12-22 23:39] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/last-loop-lepin cat > api/src/probe.test.ts <<'E' import { beforeEach, expect, it, vi } from … n --project back-e2e api/src/probe.test.ts api/src/probe-pool.test.ts 2>&1 | cut -c1-420 | tail -110)
- [2026-12-22 23:39] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='.claude/skills/quality-dashboard/SKILL.md';s=open(p).read … e.ai/code/session_01K69KnC6hHgba1Eqfb1xe3d" 2>&1 | tail -8; git log --oneline -2; git status --short)
- [2026-12-22 23:43] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat > /tmp/claude-0/s/549476486693/scratchpad/talos/edit2.py <<'E' import re,pathlib R=pathlib.Path( … ad/talos/edit2.py && cd apps/talos && npx oxfmt api/src >/dev/null; npx tsc --noEmit 2>&1 | head -40)
- [2026-12-22 23:50] `talos` getTableConfig(memoryAliasTable).primaryKeys[0].columns.includes(getTableColumns(memoryAliasTable).entitySlug) answered false, so the key of the composite tables came out empty and the export page loop never moved on (where: apps/talos/api/src/memory/memory.repository.ts listKeyColumns)
- [2026-12-22 23:53] `lepin` with the local postgres.js pool capped at 4 connections, the back-e2e suite hung over 9 minutes in runWithWritesToTableHeld: vitest's 30 s test timeout and the helper's 10 s deadline never ended the run (where: apps/last-loop-lepin/api/src/auth/password-account.service.test.ts)
- [2026-12-22 23:53] `lepin` behaviours 2 and 3 were already on main since d4e5fea9c (2026-12-15 18:49 UTC), five hours after the BORSOFR-15 event the spec cites (where: docs/features/last-loop-lepin/refusals-and-schema-conflicts/spec/spec.md)
- [2026-12-22 23:56] `pragma` extractSessionCookie in test/auth-utils.ts returns the bare value, so a request sent with { cookie: extractSessionCookie(response) } answered 401 (where: apps/pragma/api/src/auth/member-session.middleware.test.ts)
- [2026-12-22 23:58] `talos` seven selects under Promise.all in one postgres.js transaction took 1520 ms on one connection, against 571 ms on seven pool connections (where: apps/talos/api/src/memory/memory-context.repository.ts, bench through a 100 ms TCP proxy)
