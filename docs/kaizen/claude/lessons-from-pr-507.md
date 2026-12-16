# Friction log of claude/lessons-from-pr-507

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 01:17] `hook:no-broad-kill` reached for `pkill -f "http.server 8765"` on a machine other agents share (where: Bash cd /tmp/claude-0/s/940479962141/scratchpad && (python3 -m http.server 8765 >/dev/null 2>&1 &) ; prin … kz; echo "ok exit=$?"; agent-browser --session kz close >/dev/null 2>&1; pkill -f "http.server 8765")
- [2026-12-16 01:33] `main` pnpm exec prettier ran Prettier 3.8.1 from /opt/node22/bin with no prettier package in the repository (where: scripts/check-coupled-lists.sh:36 and pnpm exec prettier --version)
- [2026-12-16 01:33] `main` balance printed added 85, removed 50 after the page-health fold, and pre-push refused the push (where: scripts/kaizen.sh balance, then git push (pre-push))
- [2026-12-16 01:46] `hook:no-discarding-reset` ran `git checkout -- scripts/browser/ `, which would discard uncommitted work (where: Bash git checkout -- scripts/browser/ && git status --short)
