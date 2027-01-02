# Friction log of claude/focused-thompson-del30v

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2027-01-01 20:14] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; scripts/dev-server.sh stop skull-king 2>&1 | tail -2; git add docs/features/ … sion: https://claude.ai/code/session_01K69KnFXiXN35KaWoANXr5J" 2>&1 | tail -15; git log --oneline -1)
- [2027-01-02 00:02] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2027-01-02 00:14] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash pnpm --filter @borso-app/skull-king run typecheck 2>&1 | tail -3 pnpm exec oxfmt --check $(git diff  … ck-vocabulary-paths.sh 2>&1 | tail -4; npx --no tsx scripts/check-vocabulary-paths.ts 2>&1 | tail -4)
- [2027-01-02 00:26] `fix-round-09` the run found no defect and wrote no picture in the folder, so a new state could not be looked at from it (where: pnpm screens skull-king --shots <folder>)
- [2027-01-02 01:27] `open-pr-01` visual-validation-2027-01-02-0102.md marks rows 31 and 54 UNVERIFIABLE because skull-king stays in French; the entry at this line gives a changeLanguage script, which showed both English texts on the local app (where: docs/knowledge/agent-browser-cli-quirks.md:521)
- [2027-01-02 01:27] `open-pr-01` the open-pr brief asked for step 6 to publish FAIL screenshots; step 6 brings the run back and drops the worktree, publishing is step 7 (where: .claude/skills/visual-validation/SKILL.md step 6)
- [2027-01-02 01:28] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git push -u origin claude/focused-thompson-del30v 2>&1 | grep -v vulnerab | tail -12; exit ${PIPESTATUS[0]})
- [2027-01-02 01:41] `main` the code row is cut at the bottom: the page needs 372 px and Safari sideways on an iPhone 17 shows about 339, while pnpm screens passes at 667x375 (where: scripts/iphone.sh on https://skull-king-pr-635.preview.borso.fr, home sideways)
- [2027-01-02 01:54] `technical-expansion-cards-2027-01-02-0154` the revision changes only documents: the run says No test files found and exits 0, while the validator definition says a run that names no test file is not a pass (where: pnpm --filter @borso-app/skull-king run test:core --changed 0f83ea77ddc75a9727092f1bfb1f9e4256989522)
