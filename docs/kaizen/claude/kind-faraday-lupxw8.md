# Friction log of claude/kind-faraday-lupxw8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-13 16:55] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash git rm -rq --cached .claude/skills/plain-writing .claude/skills/code-standards .claude/skills/implementation .claude/skills/tech-lead-orchestrator 2>/dev/null; git reset -q; cp -r .claude/skills/tech-)
- [2026-12-13 16:59] `subtract` With four skill folders removed from disk and not staged, the whole-tree run printed no dead link; run against a private index holding the deletions, it printed one in docs/dantotsus/three-documents-agreed-about-a-file-that-was-never-written.md:21 (where: node scripts/docs/check-doc-links.ts)
- [2026-12-13 16:59] `subtract` Two skills told the agent to invoke /vite, /three-js, /controller and /database, and ls .claude/skills shows none of them (where: .claude/skills/technical-conception/SKILL.md:35)
