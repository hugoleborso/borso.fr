# Friction log of claude/funny-davinci-zqb4v7

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 23:09] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash scripts/dev-server.sh stop borsouvertures >/dev/null 2>&1; mkdir -p docs/features/borsouvertures/ana … git push -qu origin claude/funny-davinci-zqb4v7 2>&1 | tail -8; git status -sb; git log --oneline -2)
- [2026-12-25 23:10] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-25 23:14] `hook:mockup-before-new-screen` apps/borsouvertures/site/src/components/organisms/CardAnalysisScreen.tsx adds a screen the operator has not seen as a mockup (where: Bash cd apps/borsouvertures/site/src cat > training/card-analysis.core.ts <<'E' import { selectLastMoveSq … .json 2>/dev/null; cd apps/borsouvertures; pnpm typecheck 2>&1 | tail -20; pnpm lint 2>&1 | tail -40)
- [2026-12-25 23:14] `hook:mockup-before-new-screen` apps/borsouvertures/site/src/components/organisms/CardAnalysisScreen.tsx adds a screen the operator has not seen as a mockup (where: Bash git status --short)
- [2026-12-25 23:15] `hook:mockup-before-new-screen` apps/borsouvertures/site/src/components/organisms/CardAnalysisScreen.tsx adds a screen the operator has not seen as a mockup (where: Bash grep -rln "mockup-before-new-screen" scripts .claude docs | head; f=$(grep -rl "mockup-before-new-screen" scripts --include=*.ts | grep -v test | head -3); echo $f; cat $f | head -150)
