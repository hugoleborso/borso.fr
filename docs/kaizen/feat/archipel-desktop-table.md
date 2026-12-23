# Friction log of feat/archipel-desktop-table

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 13:49] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/archipel/site/src cat > /private/tmp/claude-502/s/482049538227/scratchpad/implementer/wire.p … menter/wire.py cd ../..; npx oxfmt site/src/components site/src/lib/wide-table* ; git status --short)
- [2026-12-23 13:59] `implementer` jsdom 31 answers matchMedia with a 1024 px window, so component tests that describe the phone ran as the wide table (where: apps/archipel/site/src/components/organisms/GameScreen.test.tsx)
- [2026-12-23 13:59] `implementer` the file sat just under the 300-line lint limit, so a layout change of about 45 lines required extracting two components (where: apps/archipel/site/src/components/organisms/GameScreen.tsx)
