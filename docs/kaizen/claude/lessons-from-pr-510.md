# Friction log of claude/lessons-from-pr-510

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 09:15] `operator-messages-510` a kinds=[user] page of 100 events came back inline at about 45k characters into the agent's context, while kinds=[user,assistant] pages of the same session spilled to files of 78k to 696k characters; each page covered 2 to 10 minutes of activity, 15 pages for the whole session (where: mcp__claude-code-remote__list_events session_01K69KnArSGTk5W63c6wrWgu kinds=[user])
