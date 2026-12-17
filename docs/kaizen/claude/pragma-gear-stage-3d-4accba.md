# Friction log of claude/pragma-gear-stage-3d-4accba

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-15 13:32] `main` both fail: /usr/lib/postgresql/16/bin is absent, and flock and setsid are not found (where: scripts/local-postgres.sh and scripts/dev-server.sh on macOS)
- [2026-12-16 01:13] `main` on macOS, env bash is 3.2 and four pre-commit checks stop on declare -A; the commit passed once Homebrew bash 5.3 was installed (where: scripts/lint-staged-files.sh:87)
- [2026-12-16 01:16] `hook:no-broad-kill` reached for `pkill -f "gear-stage-3d-4accba.*vite"` on a machine other agents share (where: Bash sed -i '' 's/\*Nobody yet\*/*Nobody*/; s/Nobody yet/Nobody/' docs/features/pragma/gear-stage-3d/spec … gear-stage-3d-4accba.md | cut -c1-400 timeout 100 scripts/dev-server.sh start pragma 2>&1 | tail -15)
- [2026-12-16 01:33] `visual-validator` answered 'ffmpeg not found or failed to execute', and ffmpeg is not on PATH on the operator's Mac, so no motion recording (where: agent-browser record start)
- [2026-12-16 01:33] `visual-validator` printed effect_not_observed, the box ended checked, and the request log held two PUTs for that item; a plain click sent one (where: agent-browser check 'input[aria-label="Guitar voice mic : installé"]' on /sessions/:id/gear)
- [2026-12-16 01:50] `visual-validator` five spec rows had no endpoint to run against; they ran once the real API was started on port 3018 with a postgres:17-alpine container and a proxy to the running site (where: localhost:5174, in-memory stand-in API)
- [2026-12-17 09:17] `hook:merge-on-moved-base` tried to merge a pull request beside base commits no CI run tested with it (where: Bash gh pr view 509 --json state,mergeStateStatus,headRefOid,labels; gh pr checks 509 | cut -f1,2 | grep  … ergeCommit,mergedAt; gh run list --branch main --limit 6 --json databaseId,name,status,headSha,event)
