# Friction log of feat/talos-mcp-connector

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-29 12:44] `plan` an API 404 reaches the client as 200 text/html, the distribution's SPA error response rewrites it (where: curl https://talos.borso.fr/api/does-not-exist)
- [2026-11-29 12:50] `plan` sandbox runs node v22.23.5, pnpm warns Unsupported engine wanted node >=24 (where: pnpm exec tsx (apps/talos))
- [2026-11-29 12:50] `plan` a POST under /oauth/authorize/ reaches the S3 origin and answers 403 text/html, the behaviour pattern /oauth/authorize matches only the exact path (where: curl -X POST https://pragma.borso.fr/oauth/authorize/options)
- [2026-11-29 12:57] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-11-29 13:18] `implement` A draft written through draft.upsert without attributes never appears in GET /api/drafts; the plan's create_draft row sent none. (where: apps/talos/api/src/agent/memory-write-tools.controller.test.ts)
- [2026-11-29 13:32] `implement` agent-browser: command not found in this sandbox; CLAUDE.md says to call it directly (where: agent-browser (bash))
- [2026-11-29 13:36] `implement` agent-browser is not on PATH in this sandbox; it lives at node_modules/.bin/agent-browser (where: scripts/browser/broken-images.sh:14)
- [2026-11-29 13:39] `hook:validation-runs-as-its-agent` a subagent loaded /technical-validation, which needs the Agent tool it does not have (where: Skill)
- [2026-11-29 13:45] `technical-validation` HEAD moved from 1cdbab7 to 7c36836 (docs-only kaizen commit) while the review ran (where: git rev-parse HEAD)
- [2026-11-29 13:45] `technical-validation` 937 mutants, Stryker's own estimate above one hour for one validation run (where: scripts/mutate-changed.sh 44b40bf apps/talos)
- [2026-11-29 13:56] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/apps/talos/site/src && python3 - <<'EOF' def rep(p,old,new): s=open(p).read() assert old in s,(p,old) s=s.replace(old,new,1) open(p,'w').write(s) rep('lib/queries/assistant-gran)
- [2026-11-29 14:05] `fix-1` the data shape says registeredFrom is for the hourly limit; after moving the limit onto auth_attempt the column is only recorded, and the spec is not this subagent's to edit (where: docs/features/talos/mcp-connector/spec/spec.md:21)
- [2026-11-29 14:14] `technical-validation-2` every pnpm command prints 'Unsupported engine: wanted node >=24 (current v22.23.5)' in this sandbox (where: pnpm exec oxlint --type-aware <files>)
- [2026-11-29 14:14] `technical-validation-2` piping the lint run into tail printed EXIT=0 from tail; had to rerun with output redirected to read oxlint's own exit code (where: pnpm exec oxlint --type-aware $files | tail)
- [2026-11-29 14:16] `visual-validation` agent-browser: command not found on PATH; binary exists at node_modules/.bin/agent-browser (0.41.2) (where: agent-browser (bash PATH))
- [2026-11-29 14:17] `visual-validation` exits 127 'agent-browser: command not found' unless node_modules/.bin is prepended to PATH (where: scripts/browser/broken-images.sh)
- [2026-11-29 14:22] `visual-validation` click printed Done and the passkey mutation did not start; element.click() via eval did (where: agent-browser click @e3 on /oauth/consent)
- [2026-11-29 14:22] `visual-validation` no agent-browser command for a WebAuthn virtual authenticator; drove WebAuthn.addVirtualAuthenticator over raw CDP from a scratch node script (where: /oauth/consent passkey step)
- [2026-11-29 14:28] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash FILES=$(git status --short | awk '{print $2}' | grep -E '\.tsx?$'); node_modules/.bin/prettier --write $FILES apps/talos/site/src/i18n/fr.json >/dev/null 2>&1; echo prettier=$?; node_modules/.bin/oxli)
- [2026-11-29 14:31] `fix-visual` agent-browser is not on PATH in this sandbox; it lives at node_modules/.bin/agent-browser (where: Bash: agent-browser)
