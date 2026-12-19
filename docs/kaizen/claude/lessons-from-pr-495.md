# Friction log of claude/lessons-from-pr-495

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-19 17:05] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-19 17:39] `sweep-495` the command printed nothing and exited 0, with --help read as the base ref (where: pnpm exec tsx scripts/pr/check-feature-records.ts --help)
- [2026-12-19 17:39] `sweep-495` the first count was added 103, removed 40; pnpm exec knip printed nothing, and no script was unreferenced, so the removals came from two git runners folded into one and from comment history that linked records hold (where: scripts/kaizen.sh balance)
- [2026-12-19 17:39] `sweep-495` the test asserted that a fresh scaffold passes both ADR gates, the behaviour friction line 8 of the shipping log reports as a defect (where: scripts/adr.test.ts)
- [2026-12-19 17:39] `sweep-495` the SessionStart warning named run 50504976010 as red while the run of the fix, on 4d55006d0, was in progress; main had also moved to 22eb14aaf, which this worktree's origin/main did not have (where: gh api repos/{owner}/{repo}/actions/workflows/full-suite.yml/runs)
