# Friction log of claude/lessons-from-pr-615

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-27 09:26] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash python3 - <<'E' p='docs/features/meta/lessons-from-pr-615/cost.md'; s=open(p).read() s=s.replace("21 … 5 git commit -q -F /tmp/claude-0/s/665782031186/scratchpad/msg 2>&1 | tail -40; git log --oneline -2)
- [2026-12-27 09:59] `hook:worktree-agent-starts-on-branch` a worktree agent would start without uncommitted changes (where: Agent)
- [2026-12-27 10:15] `visual-lessons-615-2026-12-27-1010` a red bar over a third of « Create » printed no partly hidden control on any of the four sizes (where: pnpm exec tsx scripts/browser/screens.ts on Archipel's home)
- [2026-12-27 10:15] `visual-lessons-615-2026-12-27-1010` printed "" is partly hidden, -1 to 19 px twice on each of the four sizes, for an input nobody sees (where: scripts/browser/screens.ts on Last Loop /admin, Configuration)
- [2026-12-27 10:18] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-27 10:32] `visual-lessons-615-2026-12-27-1135` « the page shows that answer » could not be turned into one browser check: after an accepted creation the tab in front shows no edition, and « Édition en cours » shows it (where: spec K1, Last Loop /admin Configuration, « Nouvelle édition »)
- [2026-12-27 10:32] `visual-lessons-615-2026-12-27-1135` the second upload of the same file printed Done and the page received a cancel event and no change event (where: agent-browser upload '#create-gpx' <same file>)
- [2026-12-27 10:45] `hook:no-whole-browser-suite` ran a whole browser suite, which CI runs on the pull request (where: Bash cd /home/user/borso.fr/apps/archipel && S=/tmp/claude-0/s/665782031186/scratchpad; cp $S/tc.ts brows … ake/run.log | grep -E "FAIL|Tests |AssertionError|Duration" | sort | uniq -c | head -20; ls $S/flake)
- [2026-12-27 14:34] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash S=/tmp/claude-0/s/665782031186/scratchpad; F=docs/quality/hook-firings/claude/lessons-from-pr-615.ts … essons-from-pr-615 > $S/push2.log 2>&1; echo "push $?"; tail -15 $S/push2.log; git status -sb | head)
