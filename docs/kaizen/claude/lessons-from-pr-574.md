# Friction log of claude/lessons-from-pr-574

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-24 09:06] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr cat > packages/shared/query-cache/undo-own-change.core.test.ts <<'E' import { … ge.core.ts 2>&1 | tail -50; npx tsc --noEmit | head; ../../scripts/lint-workspace.sh 2>&1 | tail -30)
- [2026-12-24 09:09] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr/apps/pragma python3 - <<'E' import re p='site/src/lib/queries/tasks.queries.t … sion: https://claude.ai/code/session_01K69KnFD2srqFF62ACedTxZ" 2>&1 | tail -20; git log --oneline -1)
- [2026-12-24 09:24] `rollbacks` WRITING_METHOD_NAMES holds setQueryData and setQueriesData only; a key written in onMutate through writeOptimistically or writeKeepingStaleness is not counted as written, and teaching it writeOptimistically reported 10 refetches in pragma (where: lint-rules/no-refetch-of-optimistically-written-query.js:20)
- [2026-12-24 09:24] `rollbacks` two refused writes of the same field in a row (T0 to T1, then T1 to T2) end on T1 and not T0 (where: packages/shared/query-cache/undo-own-change.core.ts)
- [2026-12-24 10:14] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; Q=packages/shared/query-cache; git rm -q $Q/undo-own-change.core.ts $Q/undo- … .ts --include=*.tsx | grep -v "test\|import" | grep -vE "=> *\{?$|\(old|\(cache|\(now" | cut -c1-190)
- [2026-12-24 10:16] `visual-refused-writes-2026-12-24-1005` the dev server named in the brief serves the main checkout, whose packages/shared/query-cache changed while the validator ran; the page went blank with SyntaxError: no export named 'undoWholeValue' (where: http://localhost:5174/inspirations, 10:14)
