# Friction log of feat/talos-mcp-connector

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-29 12:44] `plan` an API 404 reaches the client as 200 text/html, the distribution's SPA error response rewrites it (where: curl https://talos.borso.fr/api/does-not-exist)
- [2026-11-29 12:50] `plan` sandbox runs node v22.23.5, pnpm warns Unsupported engine wanted node >=24 (where: pnpm exec tsx (apps/talos))
- [2026-11-29 12:50] `plan` a POST under /oauth/authorize/ reaches the S3 origin and answers 403 text/html, the behaviour pattern /oauth/authorize matches only the exact path (where: curl -X POST https://pragma.borso.fr/oauth/authorize/options)
- [2026-11-29 12:57] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
