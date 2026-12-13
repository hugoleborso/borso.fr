# Friction log of claude/kind-faraday-lupxw8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-13 16:55] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash git rm -rq --cached .claude/skills/plain-writing .claude/skills/code-standards .claude/skills/implementation .claude/skills/tech-lead-orchestrator 2>/dev/null; git reset -q; cp -r .claude/skills/tech-)
- [2026-12-13 16:59] `subtract` With four skill folders removed from disk and not staged, the whole-tree run printed no dead link; run against a private index holding the deletions, it printed one in docs/dantotsus/three-documents-agreed-about-a-file-that-was-never-written.md:21 (where: node scripts/docs/check-doc-links.ts)
- [2026-12-13 16:59] `subtract` Two skills told the agent to invoke /vite, /three-js, /controller and /database, and ls .claude/skills shows none of them (where: .claude/skills/technical-conception/SKILL.md:35)
- [2026-12-13 17:03] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash mkdir -p /tmp/claude-0/s/882221289594/scratchpad/clis && git mv -k .claude/skills/adr/template.md docs/adr/template.md 2>&1; git status --short | head)
- [2026-12-13 17:14] `hook:subagent-no-staging` a subagent ran a git command that writes the shared index (where: Bash python3 - <<'EOF' def sub(p, pairs): for old,new in pairs: s=open(p).read() assert old in s, (p, old) open(p,'w').write(s.replace(old,new)) sub('.claude/agents/technical-validator.md', [ ("open the bl)
- [2026-12-13 17:15] `clis` export GIT_INDEX_FILE=<private copy> followed by git add -A was refused as writing the shared index; the brief asked for a private index to run check-doc-links --staged (where: scripts/hooks/checks/subagent-no-staging.core.ts:9)
- [2026-12-13 17:17] `clis` the section described an Architecture choices section with three levels of details; .claude/skills/open-pr/SKILL.md describes one Decisions table row per ADR (where: docs/adr/README.md, section How /open-pr uses ADRs)
- [2026-12-13 17:17] `clis` a record scaffolded from the template with every placeholder unfilled passed both ADR gates (where: scripts/adr.sh new zz-probe, then scripts/check-adr-criteria.sh and scripts/check-adr-numbers-resolve.sh)
- [2026-12-13 17:17] `clis` hook, setup, config and types files were added unmarked in 2 of 8, 7 of 17, 5 of 8 and 1 of 8 cases while each layer has a declared blueprint (where: pnpm exec tsx measure over origin/main --first-parent -150, files added under apps/)
