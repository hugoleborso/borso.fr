# Friction log of claude/wonderful-ride-qsvrhg

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 11:37] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/features/archipel/lagoon-look/spec/spec.md' s=open(p … oneline -2; git push -u origin claude/wonderful-ride-qsvrhg 2>&1 | tail -3; git status -sb | head -4)
- [2026-12-26 12:17] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git push -u origin claude/wonderful-ride-qsvrhg 2>&1 | tail -5; exit ${PIPESTATUS[0]})
- [2026-12-26 21:33] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 21:34] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 21:34] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-26 21:38] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat > /tmp/claude-0/s/596737756571/scratchpad/merge-main/tests2.py <<'E' D='apps/archipel/site/src/l … (npx tsc --noEmit 2>&1 | head -40); npx vitest run --project core site/src/lib/board 2>&1 | tail -90)
- [2026-12-26 21:58] `merge-main` pnpm 10 started a pnpm install inside the copy and waited at a prompt for 10 minutes (where: pnpm exec in a git archive copy whose node_modules are links)
- [2026-12-27 02:03] `fast-tests` eight agent-browser Chromium GPU processes, 4 to 11 min of CPU each, hold about 35 % of a core each while other agents work; load average 15 to 24 on 4 cores (where: ps -eo pcpu,cputime,args --sort=-pcpu)
- [2026-12-27 02:03] `fast-tests` each page opened in a browser test asked the Vite dev server for 492 files and took 3.7 to 4.3 s to load, the built site 24 files and 1.5 s to the board (where: apps/archipel/browser/browser-table.test-utils.ts startSite)
- [2026-12-27 02:21] `fast-tests` eleven agent-browser sessions of one worktree (wf_227a5227-0ae-17) stay open 13 to 46 min, each Chromium at nice -8 and about a third of a core, so a core test run that took 107 s took over 10 min (where: agent-browser sessions vv02-c2, vv02-m, vv02-ins, vv02-en, vv02-a, vv02-b, vv02-c, vv02-j, vv02-ph, vv02-q, visual-validation-02)
- [2026-12-27 02:27] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash D=/tmp/claude-0/s/596737756571/scratchpad/lagoon-fixes; A=$PWD/apps/archipel; cat > $D/d12.ts <<EOF  … ols:[]}),'noctl-samefr'); }} EOF cd apps/archipel && time npx tsx --tsconfig tsconfig.json $D/d12.ts)
- [2026-12-27 03:16] `lagoon-fixes` At 412 px the victory title of a winner named with 24 W runs past both edges of the window (where: apps/archipel/site/src/components/organisms/VictoryScreen.tsx:70)
- [2026-12-27 03:16] `lagoon-fixes` The database starts empty, so a table of six with long names, a sent offer and a finished game had to be seeded by a throwaway script (where: scripts/dev-server.sh start archipel)
- [2026-12-27 03:16] `lagoon-fixes` The emulated density paints a fainter row at a half pixel edge that a browser started with --force-device-scale-factor=2.625 does not paint (where: agent-browser set viewport 412 720 2.625)
- [2026-12-27 03:37] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add apps/archipel && git -c core.editor=true cherry-pick --continue >/dev/null && git log --onel … tion/template.md .claude/skills/technical-validation/template.md | head -120; date -u +%Y-%m-%d-%H%M)
- [2026-12-27 04:05] `technical-lagoon-look-2026-12-27-0338` after table.play() of a roll the log held no gain in 78 of 80 reads, and held it in 80 of 80 reads made 100 ms later (where: apps/archipel/browser/browser-table.test-utils.ts:182)
- [2026-12-27 04:05] `technical-lagoon-look-2026-12-27-0338` the full run ended with 1 failed test of 251 and a second run of the same code with a wait passed 251 (where: pnpm --filter @borso-app/archipel run test:browser)
