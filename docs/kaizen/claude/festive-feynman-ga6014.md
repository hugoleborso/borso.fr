# Friction log of claude/festive-feynman-ga6014

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-11 17:10] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-11 17:12] `inventory` Self-punch always sends clientLat/Lng null; requestPosition (lib/request-position.utils.ts:31) and out-of-zone states are unused outside tests, and the server never answers out-of-zone, so the geofence the UI models does not exist (where: apps/last-loop-lepin/site/src/components/organisms/SelfPunchModal.tsx:154)
- [2026-12-11 17:12] `inventory` PUT /api/admin/punches/:id (correct finishedAt) has no caller in site/src; CorrectionPanel only voids, so the 'correction' term in VOCABULARY.md describes an API-only capability (where: apps/last-loop-lepin/api/src/punch/punch.controller.ts:49)
- [2026-12-11 17:12] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash git add docs/kaizen/claude/festive-feynman-ga6014.md && git commit -q -m "docs(meta): log inventory friction for the 3L 2027 spec Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com> Claude-Session)
- [2026-12-11 17:45] `technical-conception-01` the spec cites RunnerProfilePage.tsx:236, the file has 154 lines; the current-edition read is at line 40 (where: docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md Q.O.D. row 13)
- [2026-12-11 17:45] `technical-conception-01` the spec's step 6 has an organiser tap Payé in the admin, and no board of the approved canvas shows a registrations or payment list (where: Design canvas NAHvkdxnmCgGxzgG7YJi6r, boards Admin/AdminClavier/AdminConfig)
