# Friction log of claude/talos-rail-borders

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-14 16:22] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-14 16:25] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/apps/talos && sed -i 's/<li className="relative overflow-hidden border-b border-line last:border-b-0">/<li className="relative overflow-x-clip border-b border-line last:border-b)
- [2026-12-14 16:29] `borders` the skill says not to run without plan.md; docs/features/talos/rail-borders has only spec/ and the brief said run /implementation on the spec (where: .claude/skills/implementation/SKILL.md 'When to invoke')
- [2026-12-14 16:29] `borders` the moment-tone assertion read the rail of 'Plus tard', a group with one row, so it broke when a one-row card stopped drawing a line (where: apps/talos/site/src/App.todo.test.tsx:207)
- [2026-12-14 16:39] `visual-validator` the swipe lifts right after its last move, so the mid-swipe state (action colour revealed) can only be shown by recording and scanning frames, never by a screenshot (where: scripts/phone.sh swipe)
- [2026-12-14 16:39] `visual-validator` recorded frames come out 376x812 at scale 1, so a corner check on a recording has a third of the screenshot's resolution (where: agent-browser record at viewport 375x812 scale 3)
- [2026-12-14 16:40] `hook:validation-runs-as-its-agent` a brief hands /technical-validation to a general-purpose subagent, which cannot dispatch (where: Agent)
- [2026-12-14 16:40] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-14 16:41] `main` printed no gated file or mutation setup changed and exited 0 although apps/talos/site/src/components/organisms/today-agenda.core.ts changed; apps/talos as the path mutated it (where: scripts/mutate-changed.sh <base> talos)
