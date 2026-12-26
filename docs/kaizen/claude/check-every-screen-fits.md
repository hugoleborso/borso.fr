# Friction log of claude/check-every-screen-fits

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 19:29] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/standards/10-testing.md';s=open(p).read() sec='''##  … e/session_01K69KnC8vVm76LQaUPJCVWK" 2>&1 | tail -30; git log --oneline -1; git status --short | head)
- [2026-12-26 20:11] `walk-small` with load average about 40 on 4 cores, pnpm screens borso-fr reported about 20 'did not open ... finds no locator' entries that disappeared when run with --shard n/24 (where: scripts/screens/check-screens.ts:18 STEP_TIMEOUT_MS)
- [2026-12-26 20:11] `walk-small` borso.fr pages load Google Fonts; in the walk 'Septembre' was reported covered in the fallback font, and measured 46 px in 43 px with Instrument Serif fetched by curl (where: scripts/screens/check-screens.ts:27 --host-resolver-rules)
