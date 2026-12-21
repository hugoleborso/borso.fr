# Friction log of claude/lessons-from-pr-511

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 16:47] `technical-validator` printed 'No test files found' and exited 0 for a branch whose only app change is api/src/__test/test-seed.service.ts (where: pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed ddc41e74d5411b66109a056cb39217e07d917af3 --coverage)
- [2026-12-16 16:49] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash cd /home/user/borso.fr && timeout 600 pnpm --filter @borso-app/last-loop-lepin run test:e2e -- src/__test/test-seed.controller.test.ts 2>&1 | tail -15)
- [2026-12-17 09:30] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Description: 224 countable chars, limit 200 [pr-body] 1 violation(s) in the title and body (where: Bash B=/tmp/claude-0/s/369583346840/scratchpad/pr/body.md && sed -i 's/ A site change now also needs a te … 1' 2>&1 | tail -2 && gh api -X PATCH repos/hugoleborso/borso.fr/pulls/516 -F body=@$B --jq .html_url)
- [2026-12-17 11:42] `hook:merge-on-moved-base` tried to merge a pull request beside base commits no CI run tested with it (where: Bash gh api repos/hugoleborso/borso.fr/pulls/516 --jq '.head.sha,.mergeable_state,.merged' && gh api -X P … 516/merge -f merge_method=squash -f sha=9c303fb52c96d436af6c355b431dd92af647f1ec --jq '.merged,.sha')
