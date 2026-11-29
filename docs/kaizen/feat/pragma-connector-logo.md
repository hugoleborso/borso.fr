# Friction log of feat/pragma-connector-logo

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-29 13:39] `pragma-logo` pnpm warns Unsupported engine: wanted node >=24, current v22.23.5 in this sandbox (where: pnpm run typecheck (worktree))
- [2026-11-29 15:31] `visual-validator` agent-browser not on PATH in the sandbox; found only at node_modules/.bin/agent-browser (where: bash: agent-browser)
- [2026-11-29 15:33] `visual-validator` no seeded MCP bearer token for validators; reading serverInfo took a full OAuth register + PKCE + consent run by hand, with the redirect URL read from a chrome-error page (where: http://localhost:5174/mcp initialize)
- [2026-11-29 15:41] `main` pragma-pr-436 preview schema creation failed with: column "song_id" does not exist; PR #434's pragma preview on the same main base passed at 14:55 (where: preview.yml run 46279243016, deploy (pragma), App/Db/Schema)
