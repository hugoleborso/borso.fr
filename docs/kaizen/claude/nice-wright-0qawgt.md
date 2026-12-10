# Friction log of claude/nice-wright-0qawgt

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-01 00:31] `main` On a fresh clone every hook exited with ERR_MODULE_NOT_FOUND for oxc-parser; node_modules was absent and no [install-repo-deps] line appeared at SessionStart (where: scripts/hooks/hook.ts)
- [2026-12-01 00:31] `main` A ruleset named main exists with an empty include list, while the backlog row and a dantotsu said there was none (where: gh api repos/hugoleborso/borso.fr/rulesets)
- [2026-12-01 00:36] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $D/body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash D=/tmp/claude-0/-home-user-borso-fr/c90a6120-8688-511b-b7e1-e644d5b3c0b5/scratchpad; pnpm exec tsx scripts/pr/check-pr-body.ts $D/draft.md --render 2>/dev/null > $D/body.md && printf '\n🤖 Generated w)
