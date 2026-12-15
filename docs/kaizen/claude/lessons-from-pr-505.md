# Friction log of claude/lessons-from-pr-505

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-15 19:06] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $L/kbody.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash L=/tmp/claude-0/s/369583346840/scratchpad && N=$(gh api repos/hugoleborso/borso.fr/pulls -X POST -f  … ]=kaizen' --jq '.[].name'; pnpm exec tsx scripts/pr/deploy-fanout.ts origin/main HEAD 2>&1 | tail -3)
- [2026-12-15 19:06] `hook:api-validation` opened a pull request changing an API without a technical-validation report (where: Bash L=/tmp/claude-0/s/369583346840/scratchpad && N=$(gh api repos/hugoleborso/borso.fr/pulls -X POST -f  … ]=kaizen' --jq '.[].name'; pnpm exec tsx scripts/pr/deploy-fanout.ts origin/main HEAD 2>&1 | tail -3)
- [2026-12-15 19:09] `technical-validator` a change only to apps/borsouvertures/test/database-utils.ts selected no test file; the deletion was checked with the app's typecheck instead (where: pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed d4e5fea9c)
- [2026-12-15 19:11] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash python3 - <<'EOF' p='scripts/kaizen/operator-messages.core.ts' s=open(p).read() s=s.replace("functio … &1; echo m=$?; grep -i -E "score|survived" /tmp/claude-0/s/369583346840/scratchpad/mut.log | tail -4)
