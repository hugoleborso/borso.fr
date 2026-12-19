# Friction log of claude/better-auth-migration

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-19 11:33] `main` /tmp/claude-0 went back to mode 700 mid-session; a Postgres run as the postgres user lost its data directory (where: /tmp/claude-0 permissions)
- [2026-12-19 11:33] `main` seed prompt said to read the sibling branch's Better Auth ADR first; branch absent at start, and once pushed held only an SES backlog entry (where: git ls-remote origin claude/festive-knuth-c5cowa)
- [2026-12-19 12:32] `main` operator answered the records question on a credential migration with: no need to ask me this kind of question, move on (where: .claude/skills/specification/SKILL.md step 3 (Records questions))
- [2026-12-19 12:33] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-19 12:48] `plan` the corpus holds 18 SQL inputs and no record of what dsql-lint or the local checker answered for each, so the verdict table had to be rebuilt by running both (where: docs/features/meta/shared-account-handling/spec/prototype/lint-corpus/)
- [2026-12-19 12:48] `plan` row counts of member_credential, member_passkey, assistant_grant and last-loop-lepin accounts are refused by the reader, so the size of each data copy stays unknown at planning time (where: scripts/db-read.sh)
- [2026-12-19 13:07] `lint-gate` plan risk register says the API Lambda and the migration resource have no CloudFormation ordering; grantConnect already adds DependsOn, and a PreviewableApp test passed with no code change (where: infra/cdk/src/constructs/dsql-schema.ts:236)
- [2026-12-19 13:07] `lint-gate` plan says reportFailure sends each invalid_grant refusal with oauth.client; an unknown refresh token returns invalid_grant with no report, only replays are reported (where: apps/pragma/api/src/oauth/token.service.ts:129)
- [2026-12-19 13:07] `lint-gate` the prototype migration holds no text[] column, so the ADR claim that dsql-lint caught Better Auth text[] columns could not be re-measured from the prototype files (where: docs/features/meta/shared-account-handling/spec/prototype/oauth-migration.sql)
- [2026-12-19 13:13] `shared` a copied refresh token with resources [issuer/mcp] answered 400 invalid_target 'client ... is not linked to resource(s)' with oauthProvider defaults, with or without a resource parameter (where: /tmp/claude-0/s/114048902500/scratchpad/shared/oauth-refresh-check.mts, POST /oauth2/token)
- [2026-12-19 13:13] `shared` the plan's builders return BetterAuthPlugin; with that return type auth.api lost the passkey and username endpoints at typecheck (where: docs/features/meta/shared-account-handling/plan/plan.md:151)
- [2026-12-19 13:13] `shared` the session cookie name gets a __Secure- prefix whenever baseURL is https unless advanced.useSecureCookies is set (where: better-auth 1.7.31 dist/cookies/index.mjs:24)
- [2026-12-19 13:13] `shared` fails for every new packages/shared/account-handling export until the app slices import them, as expected at this step (where: scripts/quality/check-shared-package-admission.ts)
- [2026-12-19 13:16] `main` shared modules built before their two consumers cannot be committed; app agents had to copy them from the main checkout's working tree (where: scripts/quality/check-shared-package-admission.ts in .husky/pre-commit)
