# Friction log of worktree-wf_d9a890e7-046-6

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 14:45] `implementation-04` the WebGL canvas behind every screen is missing its top 68 px in the picture whenever the opaque 68 px bottom bar covers its bottom, black with alpha false and page colour with alpha true (where: agent-browser screenshot http://localhost:5181/groups)
- [2026-12-26 15:41] `implementation-04` with a live WebGL sea on a machine with no graphics chip, 5 to 7 of 130 layout tests failed on 'no die is thrown' and a missing award, different ones at each run (where: pnpm --filter @borso-app/archipel run test:browser)
