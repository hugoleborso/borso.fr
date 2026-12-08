# Friction log of claude/lessons-from-pr-464

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 08:44] `operator-messages` refused with 'this checkout is on no branch. Branch first. Nothing logged.' (where: scripts/kaizen.sh log on the sweep's detached checkout)
- [2026-12-08 08:44] `operator-messages` 45 pages, each 2 to 35 minutes and 50k to 1.9M chars, because every tool result is a user event (where: mcp list_events session_01K69KnFKFghzugHrakT6Vpi kinds=[user])
- [2026-12-08 08:44] `main` the manifest error reached CI only; pre-push has no gate running it (where: github check run build on 36fc64eb7, architecture-graph.ts --check-externals)
- [2026-12-08 08:52] `lock-helper` check-shared-package-admission refused @borso/shared/persistence/database/lock-waiters: its five importers are apps/*/test/database-utils.ts, which isTestFile counts as tests (where: scripts/quality/shared-package-admission.core.ts:39)
- [2026-12-08 08:52] `lock-helper` the worktree guard refused compound commands whose text named the version-control tool, including a kaizen log line; reran as separate commands (where: Bash tool, worktree-isolated agent)
- [2026-12-08 11:39] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-08 11:39] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-08 11:39] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-08 11:42] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $S/body-post.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash S=/tmp/claude-0/s/083500303001/scratchpad && tail -n +3 $S/body.md > $S/body-post.md && N=$(gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR #464' -f head=claude/lessons-from-pr)
- [2026-12-08 11:42] `hook:visual-validation` opened a pull request changing a front end without a visual-validation report (where: Bash S=/tmp/claude-0/s/083500303001/scratchpad && tail -n +3 $S/body.md > $S/body-post.md && N=$(gh api repos/hugoleborso/borso.fr/pulls -f title='docs: lessons from PR #464' -f head=claude/lessons-from-pr)
- [2026-12-08 11:46] `visual-validator` no long-press subcommand; L1, L2 and L4 needed a hand-written CDP touch hold script (where: scripts/phone.sh)
- [2026-12-08 11:46] `visual-validator` Transform failed: Top-level await is currently not supported with the cjs output format; renaming to .mts ran it (where: pnpm exec tsx <scratchpad>/hold.ts)
- [2026-12-08 11:46] `visual-validator` the new tab opened by « Discuter » still loaded claude.ai (title 'Just a moment...') (where: agent-browser --session phone network route 'https://claude.ai/*' --abort)
