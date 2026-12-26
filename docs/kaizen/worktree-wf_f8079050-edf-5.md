# Friction log of worktree-wf_f8079050-edf-5

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 19:26] `implementation-03` two .d.ts files were written next to their sources under scripts/, outside the out dir, and stayed untracked in the checkout (where: tsc --declaration --outDir <scratch> in apps/pragma)
- [2026-12-25 19:26] `implementation-03` the whole core project took 201 s here, past the 120 s a foreground command gets, so the run moved to the background (where: pnpm --filter @borso-app/pragma run test:core)
