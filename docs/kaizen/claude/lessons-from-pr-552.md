# Friction log of claude/lessons-from-pr-552

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 10:11] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; mkdir -p ~/.cache/discarded-work; git diff HEAD -- apps > ~/.cache/discarded … d -n 1,14p docs/knowledge/wikimedia-rate-limits-the-session-egress.md; pgrep -fa "bash .*shuffle.sh")
- [2026-12-22 10:31] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout HEAD -- apps/borsouvertures/site/src/openings/other-openings.json)
- [2026-12-22 10:32] `visual-validator` The page's fetch failed with TypeError: Failed to fetch and the app said Lichess asks for a break. The same body with pattern '**/api/games/user/**' and --allow-origin 'http://localhost:5173' answered 200. (where: agent-browser network route 'https://lichess.org/api/games/**' --allow-origin '*')
- [2026-12-22 10:32] `visual-validator` The dev server registers no service worker, so the offline row needed a production build, vite preview on another port, and that server stopped. (where: http://localhost:5173/ spec behaviour 5 (offline))
- [2026-12-22 10:32] `technical-validator` the agent definition says to restore a probed file with git checkout HEAD -- <path>, and the hook refused exactly that command (where: .claude/agents/technical-validator.md, Procedure step 1, and the no-discarding-reset hook)
- [2026-12-22 10:43] `visual-validator` a page script that walked 86 game pages ended with 'CDP command timed out: Runtime.evaluate'; storing the result on window and polling it worked (where: agent-browser eval --stdin)
- [2026-12-22 10:43] `visual-validator` it reported a real touch on target at y=424 for an arrow that lay under a sticky button at y=545 before the call (where: scripts/phone.sh touch 'button[aria-label="Next move"]' at 375x667)
- [2026-12-22 10:51] `visual-validator` the import request was not answered by the route and the screen read 'Lichess asks for a break'; '**/api/games/user/**' answered it (where: agent-browser network route 'https://lichess.org/api/games/**')
- [2026-12-22 10:51] `visual-validator` the arrows were reported clear of the Analyse button by 1.5 px while the button's opaque bar covers their last 6.5 px (where: visual-validation-2026-12-22-1035.md, D2 note)
- [2026-12-22 10:58] `visual-validator` The first wait for 'input' on the home screen timed out after 25000ms, while the page was open and the next command found its buttons (where: http://localhost:5173/, agent-browser wait input)
- [2026-12-22 11:03] `visual-validator` signed out, the wait timed out after 25000 ms; the Games button was there right after (where: agent-browser wait input on http://localhost:5173/)
