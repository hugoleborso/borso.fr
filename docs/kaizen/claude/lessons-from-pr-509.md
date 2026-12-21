# Friction log of claude/lessons-from-pr-509

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 09:36] `hook:no-swallowed-push` skipped the git hooks with --no-verify or HUSKY=0 (where: Bash cd /Users/hugoborsoni/dev/borso.fr/.claude/worktrees/angry-ptolemy-9bf7f2; python3 - <<'E' import re … rep -E "setQueryData|writeKeeping|restore" | grep -v "function\|test" | cut -d: -f1 | sort | uniq -c)
- [2026-12-17 09:46] `hook:open-pr` refused a pull request body: --body-file is a shell expansion, $S/body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash cd /Users/hugoborsoni/dev/borso.fr/.claude/worktrees/angry-ptolemy-9bf7f2; S=/private/tmp/claude-502 … e main --head claude/lessons-from-pr-509 --title 'docs: lessons from PR #509' --body-file $S/body.md)
- [2026-12-21 00:19] `main` the commit ran the main checkout's .husky/pre-commit from 1370e4811, which imports .claude/skills/blueprint/blueprint-indexing.ts that main has moved (where: git commit in a worktree; core.hooksPath=/Users/hugoborsoni/dev/borso.fr/.husky/_)
