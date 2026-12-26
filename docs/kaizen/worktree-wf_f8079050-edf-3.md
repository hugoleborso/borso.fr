# Friction log of worktree-wf_f8079050-edf-3

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 18:33] `implementation-01` GET /api/concert-registrations/announcements signs the poster address again at each read, so two answers with the same concerts are not byte-identical when a concert has a poster (where: apps/pragma/api/src/uploads/uploads.adapter.ts:79)
