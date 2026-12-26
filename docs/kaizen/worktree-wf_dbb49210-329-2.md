# Friction log of worktree-wf_dbb49210-329-2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 11:26] `technical-conception-01` the spec's ALTER TABLE song ADD COLUMN source_tracks text NOT NULL DEFAULT '[]' is refused by @aws/dsql-lint with add_column_constraint (where: docs/features/pragma/mashup-and-inspired-songs/spec/spec.md:117, pnpm exec tsx scripts/check-migration-sql-dsql-lint.ts on a stub of it)
- [2026-12-26 11:26] `technical-conception-01` the spec says a tap opens the existing listen dialog, and the site holds no listen dialog, only ListenRow on the song page header (where: docs/features/pragma/mashup-and-inspired-songs/spec/spec.md:25, grep -rn 'ListenDialog' apps/pragma/site/src)
