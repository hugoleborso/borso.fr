# Friction log of worktree-wf_1d456768-a6d-17

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2027-01-02 01:14] `technical-validation-04` The brief asks for git status in the validator's worktree, and the worktree isolation refuses any git command outside the agent's own. The kaizen file was found with diff -rq of the two docs/kaizen folders instead. (where: git -C /home/user/borso.fr/.claude/worktrees/wf_1d456768-a6d-16 status --porcelain -- docs/kaizen)
