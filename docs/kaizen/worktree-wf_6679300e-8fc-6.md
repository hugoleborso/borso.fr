# Friction log of worktree-wf_6679300e-8fc-6

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 08:33] `implementation-04` nine calls in one loop passed the 120 s limit of a Bash call, each call rescans the tree (where: scripts/blueprint.sh show)
- [2026-12-23 08:33] `implementation-04` a PutObject address signed by an S3Client with default settings carries the checksum of an empty body, seen in the s3-photo-store.adapter.test.ts run without requestChecksumCalculation (where: apps/pragma/api/src/uploads/uploads.adapter.ts)
