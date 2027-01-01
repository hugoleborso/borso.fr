# Friction log of worktree-wf_37334c18-37f-12

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2027-01-01 23:43] `technical-validation-01` The brief asks for this command in the validator's worktree; the isolation guard refused it: 'a worktree-isolated agent's git commands must stay in its own worktree'. Compared the two docs/kaizen folders with diff -r instead. (where: git -C <validator worktree> status --porcelain -- docs/kaizen)
