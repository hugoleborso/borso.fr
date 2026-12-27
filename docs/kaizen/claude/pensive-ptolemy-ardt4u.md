# Friction log of claude/pensive-ptolemy-ardt4u

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 23:31] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr; mkdir -p docs/features/mois-des-darons/similar-task/spec cat > docs/features … mpares-task-titles-by-their-word-roots; cat docs/adr/template.md; git log -3 --format=%s -- docs/adr)
- [2026-12-26 23:33] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr F=docs/adr/2026-12-26T2331-mois-des-darons-compares-task-titles-by-their-word … bk E git commit -F /tmp/claude-0/s/031053386872/scratchpad/msg 2>&1 | tail -40; git log -1 --oneline)
- [2026-12-26 23:41] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; (scripts/mutate-changed.sh origin/main apps/mois-des-darons 2>&1 | grep -vE  …  --url docs/features/mois-des-darons/$f/validation/visual-validation-$(date -u +%Y-%m-%d-%H%M); done)
- [2026-12-26 23:59] `visual-similar-task-2026-12-26-2345` after about a dozen sign-ins in one seeded month the sign-in stopped giving a session, and only a new seed gave one again (where: http://localhost:5183/api/auth sign-in through the test clock)
