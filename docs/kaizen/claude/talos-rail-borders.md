# Friction log of claude/talos-rail-borders

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-14 16:22] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-14 16:25] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/apps/talos && sed -i 's/<li className="relative overflow-hidden border-b border-line last:border-b-0">/<li className="relative overflow-x-clip border-b border-line last:border-b)
- [2026-12-14 16:29] `borders` the skill says not to run without plan.md; docs/features/talos/rail-borders has only spec/ and the brief said run /implementation on the spec (where: .claude/skills/implementation/SKILL.md 'When to invoke')
- [2026-12-14 16:29] `borders` the moment-tone assertion read the rail of 'Plus tard', a group with one row, so it broke when a one-row card stopped drawing a line (where: apps/talos/site/src/App.todo.test.tsx:207)
