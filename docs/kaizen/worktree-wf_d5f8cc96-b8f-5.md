# Friction log of worktree-wf_d5f8cc96-b8f-5

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-24 02:43] `implementation-03` ports 3012 and 5182 were still held by a deleted worktree's servers, and the site's proxy port is a constant, so a second checkout needed a scratch vite config to reach its own API (where: apps/mois-des-darons/vite.config.ts LOCAL_API_PORT)
