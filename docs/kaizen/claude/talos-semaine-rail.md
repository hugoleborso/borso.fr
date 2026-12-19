# Friction log of claude/talos-semaine-rail

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-13 17:03] `rail` a key declared z.unknown() in a zod 4 object is required: a day without soiree_type failed the schema and was dropped from the week; only the test for a missing key showed it (where: apps/talos/api/src/week-load/week-load.core.ts weekDaySchema)
- [2026-12-13 17:03] `rail` a scratch test file under api/src printed nothing at all with --reporter=default, so it.each with an undefined first value could not be inspected that way (where: pnpm exec vitest run --project core api/src/week-load/zz-dbg.test.ts --reporter=default)
- [2026-12-13 17:10] `rail` the click was refused because a div.absolute.inset-0 covered the button right after load; an element.click() through eval a few seconds later worked (where: agent-browser find role button click --name Semaine on http://localhost:5180/)
- [2026-12-13 17:18] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-a65c2b6c17b93ab16/apps/talos/site/src/components/organisms && python3 - <<'EOF' p='focus-choice.core.test.ts' s=open(p).read() head_end=s.index("// @Foll)
- [2026-12-13 22:29] `visual-validator` prints '[broken-images] FAIL these images did not render: agent-browser eval - Execute JavaScript' then the eval usage text, and exits 0 (where: scripts/browser/broken-images.sh --help)
- [2026-12-13 22:29] `visual-validator` timed out after 25000ms while document.querySelector('dialog[open], [role=dialog]') found the open sheet (where: agent-browser wait '[role=dialog]' on talos day sheet)
- [2026-12-13 22:29] `visual-validator` printed Done and the Semaine view stayed unselected; an eval .click() after waiting for main h2 switched it (where: agent-browser find role button click --name Semaine --exact, talos / right after open)
- [2026-12-13 22:35] `railfix` the subagent environment named worktree agent-a65c2b6c17b93ab16 on branch claude/talos-focus-libre as its primary directory, while the brief named agent-aca7cf59e321509cb on claude/talos-semaine-rail (where: subagent environment, primary working directory)
- [2026-12-14 10:40] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-14 10:40] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
