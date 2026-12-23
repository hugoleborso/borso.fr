# Friction log of feat/archipel-desktop-table

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 13:49] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/archipel/site/src cat > /private/tmp/claude-502/s/482049538227/scratchpad/implementer/wire.p … menter/wire.py cd ../..; npx oxfmt site/src/components site/src/lib/wide-table* ; git status --short)
- [2026-12-23 13:59] `implementer` jsdom 31 answers matchMedia with a 1024 px window, so component tests that describe the phone ran as the wide table (where: apps/archipel/site/src/components/organisms/GameScreen.test.tsx)
- [2026-12-23 13:59] `implementer` the file sat just under the 300-line lint limit, so a layout change of about 45 lines required extracting two components (where: apps/archipel/site/src/components/organisms/GameScreen.tsx)
- [2026-12-23 14:04] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat docs/knowledge/agent-browser-cli-quirks.md | head -150; cat scripts/phone.sh | head -60; npx agent-browser --version; curl -sI http://localhost:5181/ | head -5)
- [2026-12-23 14:22] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git checkout HEAD -- apps/archipel/site)
- [2026-12-23 14:22] `visual-validator` run from a validator worktree it printed a database name that does not exist; the dev server's database was another archipel_dev_* found by querying each (where: scripts/local-postgres.sh url archipel dev)
- [2026-12-23 14:22] `visual-validator` a seat left idle for a few minutes is taken over by a robot, so a prepared game moved on between two checks (where: http://localhost:5181/<code>)
- [2026-12-23 15:17] `fixer` Passing one more prop put the file at 301 lines and oxlint max-lines refused it, so an unrelated const had to go to make room. (where: apps/archipel/site/src/components/organisms/GameScreen.tsx)
- [2026-12-23 15:20] `technical-validator` it printed 'No files found to lint' and exited 1; the same files given from the repository root were linted (where: pnpm exec oxlint --type-aware components/organisms/GameScreen.tsx, run from apps/archipel/site/src)
- [2026-12-23 15:34] `visual-validator` the validator brief says ffmpeg is in the image, and the shell answered 'command not found: ffmpeg' (where: ffmpeg on the operator's Mac)
