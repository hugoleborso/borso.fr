# Friction log of worktree-agent-a530b0f074764f5aa

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-09 11:51] `lint-rule-fixer` The worktree guard refused a probe command because it ended with git status, though every path was inside the worktree; rerunning without the git part worked. (where: Bash: cp + sed + oxlint + rm + git status in one command)
- [2026-12-09 11:51] `lint-rule-fixer` The brief cited this file as the precedent for reading another module, but it reads source with regular expressions; no rule under eslint-rules/ parsed another file with oxc-parser before this change. (where: eslint-rules/no-api-declaration-repeated-in-site.js:40)
- [2026-12-09 11:51] `lint-rule-fixer` Before the change, writes inside a helper and an imported factory cancelled out: the PR #473 shape passed both before and after, for different reasons, so a test of that exact shape alone could not tell the old rule from the new. (where: eslint-rules/no-refetch-of-optimistically-written-query.js:206)
