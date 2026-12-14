# Friction log of claude/lessons-from-pr-501

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-14 16:57] `transcript-pager` 46 calls paged the session: 43 spilled to files, 2 pages came back inline (before_id d5ef3823..., a955ca57...), the last returned only first_id/last_id with no has_more (where: mcp__claude-code-remote__list_events session_01K69KnBvUstroc5CjWS1pTY kinds=[user])
- [2026-12-14 16:57] `transcript-pager` 11 subagent hand-backs are plain-string user events with no parent_tool_use_id starting 'Another Claude session sent a message:'; they carry isSynthetic/isReplay true and pass a filter on string content, parent_tool_use_id and '<' / '[SYSTEM NOTIFICATION' prefixes (where: user events with string message.content in list_events pages)
- [2026-12-14 17:01] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $f, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash f=/tmp/claude-0/s/186238336606/scratchpad/body.md && sed -i 's/refused commands logged whole/refused … s from PR #501' -f head=claude/lessons-from-pr-501 -f base=main -F body=@$f --jq '.number,.html_url')
