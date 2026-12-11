# Friction log of claude/lessons-from-pr-490

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-11 08:52] `transcript-reader` 4 pages of 100 user events covered only 2026-12-10T18:18 to 19:39; the session ran 2026-12-04 to 2026-12-11 with subagent tool results inside kind user, one page reached 207000 characters, so paging to the start did not fit one agent's context (where: mcp__claude-code-remote__list_events session_01K69KnDMBiQ6Nqc26zRRRSc kinds=[user] limit=100)
- [2026-12-11 09:19] `harness` pg_ctl could not start: 127.0.0.1:53456 already in use by a TIME_WAIT client socket from the banana-rush run; 53456 is inside ip_local_port_range 32768-60999 (where: scripts/local-postgres.sh start borsouvertures (port 53456))
- [2026-12-11 09:22] `hook:open-pr` refused a pull request body: the body field points at a missing path: /tmp/claude-0/s/894587144179/scratchpad/pr/b2.md. This hook reads it before the command runs, so write it in an earlier call (where: Bash f=/tmp/claude-0/s/894587144179/scratchpad/pr/body.md && tail -n +3 $f > /tmp/claude-0/s/894587144179/scratchpad/pr/b2.md && n=$(gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR )
- [2026-12-11 09:22] `hook:api-validation` opened a pull request changing an API without a technical-validation report (where: Bash f=/tmp/claude-0/s/894587144179/scratchpad/pr/body.md && tail -n +3 $f > /tmp/claude-0/s/894587144179/scratchpad/pr/b2.md && n=$(gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR )
