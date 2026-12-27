# Friction log of worktree-wf_d9a890e7-046-13

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 21:02] `implementation-11` The whole core suite fails on atoms/SheetPanel.tsx drawing a header since commit f75c3565e, and vitest run --changed did not run that file in the slices after it, because it reads the components from disk. (where: apps/archipel/site/src/components/outside-game-surfaces.test.ts:180)
