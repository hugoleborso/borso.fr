# Friction log of claude/serene-ptolemy-trx06m

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 23:49] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; sed -i '2,3d' scripts/pr/check-copy-length.ts S=/tmp/claude-0/s/548265915802 … ard-range-switch; git log --oneline -5 -- docs/features/meta | cat; scripts/kaizen.sh 2>&1 | head -5)
- [2026-12-22 23:51] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git add .claude/agents/visual-validator.md .github/workflows/ci.yml .husky/p … e-0/s/548265915802/scratchpad/m.txt 2>&1 | tail -40; git status --short | head; git log --oneline -1)
- [2026-12-23 00:07] `audit-talos` the page is 410 px wide in 375 px and the scan answers [], the fixed bottom bar's ul counts as 350 px of one list sideways (where: scripts/hooks/checks/screen-fits.core.ts SCROLL_SCAN on http://localhost:5180/todos/b2c3d4e5f6 after Modifier)
- [2026-12-23 00:25] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash W=/tmp/claude-0/s/548265915802/scratchpad/audit-games; for a in archipel skull-king banana-rush; do  … py(v),v); E for a in archipel skull-king banana-rush; do echo "=== $a"; npx tsx $W/long.mjs $a; done)
- [2026-12-23 00:34] `audit-pragma` Each reseed gives the concert, setlist and song new random ids, so a saved URL to them stops working. (where: scripts/dev-server.sh start pragma)
- [2026-12-23 00:34] `audit-pragma` The scan was quiet on /band, 954 px in 667, where a menu list and a links list follow each other. (where: scripts/hooks/checks/screen-fits.core.ts SCROLL_SCAN)
- [2026-12-23 00:35] `audit-archipel` SCROLL_SCAN answers nothing on Archipel's log sheet while the dialog measures 14211 px of content for 500 px of view (where: scripts/hooks/checks/screen-fits.core.ts)
- [2026-12-23 00:35] `audit-skull-king` SCROLL_SCAN answers nothing on a home page of 782 px in 667, with a player list, a sideways strip and two forms (where: apps/skull-king/site/src/components/organisms/HomeScreen.tsx)
- [2026-12-23 00:35] `audit-banana-rush` SCROLL_SCAN cannot report content cut by the overflow-hidden shell, so list edges were compared by hand (where: apps/banana-rush/site/src/components/organisms/AppShell.tsx)
- [2026-12-23 00:36] `impl-pragma-a` refused because pragma already runs as impl-pragma-b in another worktree, while the brief starts two agents on pragma at once, each with its own label (where: scripts/dev-server.sh start pragma --as impl-pragma-a)
