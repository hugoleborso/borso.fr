# Friction log of claude/lessons-from-pr-435

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 23:43] `hook:no-discarding-reset` ran `git checkout -- docs/kaizen 2>/dev/null`, which would discard uncommitted work (where: Bash git diff docs/kaizen | head; git checkout -- docs/kaizen 2>/dev/null; rm -f docs/kaizen/claude/lessons-from-pr-435.md; git status --short)
- [2026-11-30 23:43] `main` SessionStart, every PreToolUse and every PostToolUse hook failed non-blocking with ERR_MODULE_NOT_FOUND for oxc-parser until pnpm install ran by hand (where: first SessionStart of this session (transcript hook record))
- [2026-11-30 23:43] `main` the proof's refusal landed in this branch's friction log; the skill says KAIZEN_LOG_REFUSALS=0 and I ran it without (where: node scripts/hooks/hook.ts fed a no-prettier probe)
- [2026-11-30 23:44] `operator-messages` 70 pages for one session (2026-11-29 12:39 to 2026-11-30 23:36), 7 human messages in total; 6 pages under the spill threshold came back inline at 55-60k characters each, mostly subagent tool results (where: mcp__claude-code-remote__list_events kinds=[user] limit=100)
- [2026-11-30 23:52] `hook:commitlint` commitlint refused a commit message: refactor(meta): keep the SessionStart import guard in its test, and point install comments at their dantotsus (where: .husky/commit-msg)
