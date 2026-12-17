# Friction log of claude/lessons-from-pr-523

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 14:14] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash pnpm --filter @borso-app/pragma run test:e2e -- api/src/__test 2>&1 | grep -E "Tests |Test Files|FAIL" | head)
- [2026-12-17 14:26] `visual-validator` No element found by text, while the snapshot listed button "The whole list" on the same page (where: agent-browser find text "The whole list" click)
- [2026-12-17 14:26] `visual-validator` the signed-in agent-browser session landed on /login on the next open, so every reseed needs a second sign-in through the form (where: POST /api/__test/seed mid-run)
- [2026-12-17 14:26] `visual-validator` the brief's spec is an inventory table, so rows 10 and 15 carry a Decision cell and no browser-checkable claim; the assertions had to be read out of the Decision and Friction text (where: docs/features/meta/lessons-from-pr-523/inventory.md as spec_path)
- [2026-12-17 14:30] `technical-validator` a green run prints full PostgresError stack JSON lines for simulated commit conflicts, burying the Test Files summary (where: pnpm --filter @borso-app/pragma run test:e2e --changed <base>)
- [2026-12-17 14:33] `visual-validator` after Show Sono, Names off/on, Top, the stage went back to the Audience view and the whole list on its own within about a minute; a 30 s retry of the same steps kept the selection (where: http://localhost:5174/sessions/<concert>/gear at 375 px, phone session)
- [2026-12-17 14:37] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Body: a body is a feature (Flow, Decisions, Before merge, Validation, Notable) or a sweep (Inventory, Shipped, Patterns), never both [pr-body] 1 violation(s) in the title and body (where: Bash D=/tmp/claude-0/s/706254325503/scratchpad/pr && cd /home/user/borso.fr && python3 - <<'EOF' p='/tmp/ … -pr-523 -f base=main -f title='docs: lessons from PR #523' -F body=@$D/kaizen-body.md --jq '.number')
