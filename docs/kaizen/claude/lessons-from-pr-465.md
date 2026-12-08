# Friction log of claude/lessons-from-pr-465

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 11:37] `transcript-reader` one oversized page spilled as persisted-output toolu_*.json (a JSON array of text blocks), the others as mcp-claude-code-remote-list_events-*.txt; pages of 52k to 63k chars came back inline at about 15k tokens each; 32 pages covered only 09:33 to 11:34 of a session that began 2026-12-07T15:28Z (where: mcp__claude-code-remote__list_events session_01K69KnFKFghzugHrakT6Vpi kinds=[user])
- [2026-12-08 11:43] `hook:open-pr` refused a pull request body: the body field is a shell expansion, ${F%.md}-body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash git push -u origin claude/lessons-from-pr-465 2>&1 | tail -3; F=/tmp/claude-0/s/271097777395/scratchpad/pr-body.md; tail -n +3 $F > ${F%.md}-body.md; gh api repos/hugoleborso/borso.fr/pulls -f title=')
