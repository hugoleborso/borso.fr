# Friction log of claude/talos-focus-libre

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-13 16:25] `pr494` subagent brief asks for /technical-validation and /visual-validation, but the subagent has no Agent tool (ToolSearch select:Agent finds nothing), so the dedicated validator agents cannot be dispatched (where: .claude/skills/technical-validation/SKILL.md step 7)
- [2026-12-13 16:25] `pr494` skill says push and commit before dispatch; the brief says subagents never commit or push (where: .claude/skills/technical-validation/SKILL.md steps 0 and 7)
- [2026-12-13 16:34] `pr494` first touch after phone.sh start reported isRealTouch false and changed nothing; the same tap again passed (where: scripts/phone.sh touch 'text=Livrer la revue Atlas' on http://localhost:5180/focus)
- [2026-12-13 16:44] `visual-validator` fill with an empty string left the input value empty while the React-controlled Ajouter button stayed enabled; Backspace presses then disabled it (where: agent-browser fill @ref "" on talos /focus)
- [2026-12-13 16:47] `visual-validator` first touch reported isRealTouch false with every event isOnTarget false; the same touch a few seconds later reached the target (where: scripts/phone.sh touch on talos /focus after agent-browser wait h1 and 600 ms)
- [2026-12-13 17:00] `fix494` refused: talos already runs from worktree agent-aca7cf59e321509cb (branch claude/talos-semaine-rail) and a second one would share its API ports, so --as gave no second server (where: scripts/dev-server.sh start talos --as fix494)
- [2026-12-13 17:00] `fix494` routing only /api/session, /api/focus and /api/focus/candidates left /api/today and /api/messages/claude-code answering 401 from the other worktree's API, which signed the page out to the passkey screen (where: agent-browser network route on http://localhost:5190/focus)
- [2026-12-13 22:23] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-a65c2b6c17b93ab16/apps/talos/site/src/components/organisms && python3 - <<'EOF' p='focus-choice.core.test.ts' s=open(p).read() s=s.replace("expect(select)
- [2026-12-13 22:30] `fix494b` first run left 2 survivors on the de-duplication filter of released titles in toggleCandidate (focus-choice.core.ts:80) while coverage was 100% (where: scripts/mutate-changed.sh 5af759311 apps/talos)
- [2026-12-13 22:30] `fix494b` the no-prettier hook refused the whole chained command, including the python edit before it, so the edit had to be rerun (where: pnpm exec prettier --write on talos site files)
- [2026-12-13 22:38] `visual-validator` verdict isRealTouch false with every event isOnTarget false, while elementFromPoint at the tap point is the chip button and the topic sheet opened (where: scripts/phone.sh touch 'text=Livrer la revue Atlas' on talos Jour chip)
- [2026-12-13 22:38] `visual-validator` refused with 'covered by <::after>' where the ::after belongs to the clicked button itself (where: agent-browser click @ref on talos Jour focus chip)
- [2026-12-13 22:42] `visual-validator` dispatching focus, visibilitychange and online events from agent-browser eval sent no request to /api/focus, so no background refetch could be driven (where: talos /focus, spec S1.5 'a background refetch')
- [2026-12-13 22:45] `fix494c` a relative screenshot path landed in another session's scratchpad folder (vv-a65), not in the shell's cwd (where: agent-browser screenshot row10.png)
- [2026-12-13 22:53] `fix494c` Unknown command: viewport; the command is set viewport (where: agent-browser viewport 375 812)
- [2026-12-13 22:53] `fix494c` Unknown command: route although agent-browser --help lists route; network route works (where: agent-browser route <url> --abort)
- [2026-12-13 22:53] `fix494c` the retry test reached a failure by refetching queries that already held data, so no read went back to pending; the browser's failure was on the first load (where: apps/talos/site/src/App.focus.test.tsx (retry test at 37851e361))
- [2026-12-13 23:02] `visual-validator` exit 1 with isOnTarget false on every event while the chip's topic sheet did open; a CSS selector on the same chip exited 0 (where: scripts/phone.sh touch 'text=Livrer la revue Atlas' on talos Jour)
- [2026-12-13 23:02] `visual-validator` no way found to trigger a background refetch from agent-browser: visibilitychange, window focus and set offline on/off each captured no /api request (where: talos /focus, spec S1.5 background refetch)
