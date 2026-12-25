# Friction log of claude/lessons-from-pr-580

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 12:45] `main` the unit test passed on a reply typed by hand, and the script still crashed on the reply Chromium sends (where: scripts/phone.sh touch on a real page, after the first fix of the ZodError)
- [2026-12-25 12:55] `hook:feature-records` opened a pull request without the records CI asks of each app it changes (where: Bash cd /home/user/borso.fr; git fetch -q origin main; git rev-list --count HEAD..origin/main; git status … 580' -F body=@/tmp/claude-0/s/717857826853/scratchpad/body.md --jq '[.number,.html_url,.draft]|@tsv')
- [2026-12-25 13:10] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout 262ffd9a2d94ea88050169682f88732594823c03 -- apps/archipel)
- [2026-12-25 13:13] `technical-archipel-2026-12-25-1256` two pixel-comparison tests fail on some runs and pass on others, with base code too, at 375, 1024 and 1440 px (where: pnpm --filter @borso-app/archipel run test:browser, table-content.browser.test.ts:358 and :381)
