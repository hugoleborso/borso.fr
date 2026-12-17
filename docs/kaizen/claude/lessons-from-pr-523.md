# Friction log of claude/lessons-from-pr-523

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 14:14] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash pnpm --filter @borso-app/pragma run test:e2e -- api/src/__test 2>&1 | grep -E "Tests |Test Files|FAIL" | head)
- [2026-12-17 14:26] `visual-validator` No element found by text, while the snapshot listed button "The whole list" on the same page (where: agent-browser find text "The whole list" click)
- [2026-12-17 14:26] `visual-validator` the signed-in agent-browser session landed on /login on the next open, so every reseed needs a second sign-in through the form (where: POST /api/__test/seed mid-run)
- [2026-12-17 14:26] `visual-validator` the brief's spec is an inventory table, so rows 10 and 15 carry a Decision cell and no browser-checkable claim; the assertions had to be read out of the Decision and Friction text (where: docs/features/meta/lessons-from-pr-523/inventory.md as spec_path)
