# Friction log of claude/better-auth-migration

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-19 11:33] `main` /tmp/claude-0 went back to mode 700 mid-session; a Postgres run as the postgres user lost its data directory (where: /tmp/claude-0 permissions)
- [2026-12-19 11:33] `main` seed prompt said to read the sibling branch's Better Auth ADR first; branch absent at start, and once pushed held only an SES backlog entry (where: git ls-remote origin claude/festive-knuth-c5cowa)
- [2026-12-19 12:32] `main` operator answered the records question on a credential migration with: no need to ask me this kind of question, move on (where: .claude/skills/specification/SKILL.md step 3 (Records questions))
