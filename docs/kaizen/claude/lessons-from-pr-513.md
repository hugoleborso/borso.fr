# Friction log of claude/lessons-from-pr-513

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 09:09] `transcript-reader` parse.py printed skill bodies, the compaction summary and Stop hook feedback as typed text; those user events carry isSynthetic: true in internal_anthropic_catchall, which the script does not check (where: scratchpad/sweep/parse.py on list_events page of session_01K69KnAryG36DQvLfrdP6j4)
- [2026-12-16 09:11] `main` auto mode classifier denied the Agent call as Auto-Mode Bypass after worktree-agent-starts-on-branch rewrote its prompt (where: Agent tool, isolation worktree, brief without the commit)
- [2026-12-16 09:11] `transcript-reader` the parser lists isSynthetic events (skill bodies, Stop hook feedback) as typed text; the agent's own log line stayed in its worktree, which was removed (where: /tmp/claude-0/s/805187610742/scratchpad/sweep/parse.py)
