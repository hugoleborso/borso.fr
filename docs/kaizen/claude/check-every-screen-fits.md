# Friction log of claude/check-every-screen-fits

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 19:29] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/standards/10-testing.md';s=open(p).read() sec='''##  … e/session_01K69KnC8vVm76LQaUPJCVWK" 2>&1 | tail -30; git log --oneline -1; git status --short | head)
- [2026-12-26 20:11] `walk-small` with load average about 40 on 4 cores, pnpm screens borso-fr reported about 20 'did not open ... finds no locator' entries that disappeared when run with --shard n/24 (where: scripts/screens/check-screens.ts:18 STEP_TIMEOUT_MS)
- [2026-12-26 20:11] `walk-small` borso.fr pages load Google Fonts; in the walk 'Septembre' was reported covered in the fallback font, and measured 46 px in 43 px with Instrument Serif fetched by curl (where: scripts/screens/check-screens.ts:27 --host-resolver-rules)
- [2026-12-26 20:14] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-26 20:52] `walk-archipel` the line says 'finds no locator(...)' while the button is on the screen and disabled (where: pnpm screens archipel, a step on a disabled button)
- [2026-12-26 21:09] `walk-darons` did not open: does not show [role=dialog] on a different screen at each run, until the walk added a step that waits for the page to stop changing (where: pnpm screens mois-des-darons, a screen opened by its address)
- [2026-12-26 21:18] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 21:19] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr python3 - <<'E' import re def sub(p,a,b): s=open(p).read(); assert s.count(a) … atchpad/archipel-final.txt 2>&1; tail -25 /tmp/claude-0/s/738271180700/scratchpad/archipel-final.txt)
- [2026-12-26 21:43] `walk-talos` a full-screen scrim button under its panel, a toast over content and text lines clipped by clip-path past the screen bottom are reported, so the walk cannot end with no defect (where: pnpm screens talos (action sheet, toasts, LongText preview))
- [2026-12-26 21:43] `walk-talos` a screen whose lazy route chunk had not drawn yet failed its shows check, and each walk screen needed a waiting step of its own (where: pnpm screens talos --skip-build)
- [2026-12-26 21:43] `walk-borsouvertures` the build fails with Cannot resolve tsconfig at path: apps/borsouvertures/apps/borsouvertures/tsconfig.json (where: pnpm screens borsouvertures (without --skip-build))
- [2026-12-26 22:06] `walk-lepin` Names cut with line-clamp to make the screen walk pass failed this test, which refuses truncate and line-clamp; the walk brief proposes both (where: apps/last-loop-lepin/site/src/screens-fit.test.tsx:607)
- [2026-12-26 22:06] `walk-lepin` A full walk took about 140 s but the call waited on another agent's lock and crossed the 600 s foreground limit several times (where: scripts/screens.sh lock)
- [2026-12-26 22:44] `walk-pragma` covered-by-header defects appear on some runs and not on others with no change to the site (where: pnpm screens pragma, /sessions/slots and registrations under banner)
- [2026-12-26 22:44] `walk-pragma` three setlists shared the same entry ids, so the walk opened a setlist with zero songs and every entry step found nothing while the plain screen passed (where: apps/pragma/test/screens/band.fixture.ts readEntries)
- [2026-12-26 23:07] `walk-borsouvertures` the build fails with Cannot resolve tsconfig at path: apps/borsouvertures/apps/borsouvertures/tsconfig.json (where: pnpm screens borsouvertures (without --skip-build))
- [2026-12-26 23:07] `walk-borsouvertures` covered: every board coordinate, by span, under a piece image whose corner is transparent (where: pnpm screens borsouvertures, any board screen)
- [2026-12-27 02:44] `technical-every-screen` each full walk waited behind the other agent's walk; the nine applications took about 57 minutes for about 25 minutes of walking (where: scripts/screens.sh lock, two validators running pnpm screens at once)
- [2026-12-27 02:44] `technical-every-screen` an error thrown in a setTimeout callback never reached page.on('pageerror'), and did without setFixedTime (where: scripts/screens/check-screens.ts page.clock.setFixedTime)
