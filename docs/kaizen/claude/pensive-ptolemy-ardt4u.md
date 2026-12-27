# Friction log of claude/pensive-ptolemy-ardt4u

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 23:31] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr; mkdir -p docs/features/mois-des-darons/similar-task/spec cat > docs/features … mpares-task-titles-by-their-word-roots; cat docs/adr/template.md; git log -3 --format=%s -- docs/adr)
- [2026-12-26 23:33] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr F=docs/adr/2026-12-26T2331-mois-des-darons-compares-task-titles-by-their-word … bk E git commit -F /tmp/claude-0/s/031053386872/scratchpad/msg 2>&1 | tail -40; git log -1 --oneline)
- [2026-12-26 23:41] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; (scripts/mutate-changed.sh origin/main apps/mois-des-darons 2>&1 | grep -vE  …  --url docs/features/mois-des-darons/$f/validation/visual-validation-$(date -u +%Y-%m-%d-%H%M); done)
- [2026-12-26 23:59] `visual-similar-task-2026-12-26-2345` after about a dozen sign-ins in one seeded month the sign-in stopped giving a session, and only a new seed gave one again (where: http://localhost:5183/api/auth sign-in through the test clock)
- [2026-12-27 00:17] `visual-similar-task-2026-12-27-0006` after about ten sign-ins in one script the API answered 429 and the page stayed on the sign-in form, so every later list read as empty; a reseed cleared it (where: POST /api/accounts/sign-in on the --built dev server)
- [2026-12-27 00:21] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/031053386872/scratchpad; V=docs/features/mois-des-darons/s … =$(date -u +%Y-%m-%d-%H%M); echo $T; scripts/pr/publish-screenshots.sh --url $V/visual-validation-$T)
- [2026-12-27 00:31] `visual-similar-task-2026-12-27-0022` the scripts a recheck reuses held the worktree path of the earlier run, and had to be edited before they ran (where: scratchpad scripts of visual-similar-task-2026-12-27-0006, lib.cjs and run.sh)
