# Friction log of claude/pragma-offline-first

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 11:57] `main` the entry says DSQL has no foreign keys; the AWS page working-with-postgresql-compatibility-unsupported-features, read 2026-12-25, says it supports foreign keys and PL/pgSQL triggers (where: docs/knowledge/dsql-postgres-compat-gaps.md)
- [2026-12-25 11:58] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash D=docs/features/pragma/the-whole-band-without-network/spec && mkdir -p $D && cat > $D/spec.md <<'EOF … echo "exit $?"; git push -u origin claude/pragma-offline-first 2>&1 | tail -5; git status -sb | head)
