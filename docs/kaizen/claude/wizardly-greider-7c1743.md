# Friction log of claude/wizardly-greider-7c1743

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 02:27] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git ls-files -mo --exclude-standard | tr '\n' ' '; F=($(git ls-files -mo --exclude-standard | grep ' … d. Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" 2>&1 | tail -30; git log -1 --stat | cat)
- [2026-12-22 02:27] `main` the skill text served named /implementation and /code-standards, while the worktree's own .claude/skills/route/SKILL.md names neither (where: Skill route, base directory /Users/hugoborsoni/dev/borso.fr/.claude/skills/route)
- [2026-12-22 02:30] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout HEAD -- apps/talos/site/src/components/organisms/AuthPanel.tsx)
- [2026-12-22 02:36] `visual-validator` a create() left pending with automaticPresenceSimulation false stayed pending after it was set to true (where: WebAuthn.setAutomaticPresenceSimulation on /login)
- [2026-12-22 02:36] `visual-validator` the page reloaded once by itself while a passkey ceremony was pending, window globals were gone and no message showed; it did not recur (where: http://localhost:5180/login)
- [2026-12-22 02:36] `visual-validator` No such file or directory (where: visual-validator brief, scripts/browser/broken-images.sh)
- [2026-12-22 02:40] `technical-validator` the brief asks for a bare hard reset, and hook:no-discarding-reset refused it (where: technical-validator brief, git reset --hard claude/wizardly-greider-7c1743)
- [2026-12-22 02:42] `visual-validator` each fresh launch prints a Chrome CVE warning advising 'agent-browser install', which this repo forbids (where: agent-browser open http://localhost:5180/login)
