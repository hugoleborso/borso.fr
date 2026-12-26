# Friction log of claude/pragma-offline-first

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 11:57] `main` the entry says DSQL has no foreign keys; the AWS page working-with-postgresql-compatibility-unsupported-features, read 2026-12-25, says it supports foreign keys and PL/pgSQL triggers (where: docs/knowledge/dsql-postgres-compat-gaps.md)
- [2026-12-25 11:58] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash D=docs/features/pragma/the-whole-band-without-network/spec && mkdir -p $D && cat > $D/spec.md <<'EOF … echo "exit $?"; git push -u origin claude/pragma-offline-first 2>&1 | tail -5; git status -sb | head)
- [2026-12-25 17:58] `main` the first draft rejected TanStack DB from its documentation page alone; the operator objected, and the package source plus a prototype contradicted two of the four stated losses (where: docs/adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md)
- [2026-12-26 00:15] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 00:17] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr/apps/pragma; sed -i "s/precedingIds: \[\"entry-0\"\],/precedingIds: ['entry-1 … c/components/organisms site/src/routes/setlists site/src/lib domain api/src/setlists 2>&1 | tail -90)
