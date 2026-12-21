# Members of pragma, skull-king, talos and last-loop-lepin keep their accounts on one shared sign-in library


## Perspectives confronted

- [x] **Client / business**: the operator chose Better Auth on 2026-12-19 and confirmed the scope the same day: pragma, skull-king, talos and last-loop-lepin move; borsouvertures (one admin password) and banana-rush (game tokens, no accounts) stay.
- [x] **Product**: each member signs in once more at the switch, with their existing passkey, Google account or password; no cookie bridge (operator, 2026-12-19).
- [x] **Tech-lead**: the operator chose one pull request for all four apps, and asked for `@aws/dsql-lint` as the DSQL migration gate in the same pull request (2026-12-19).
- [x] **Developer**: operator approved the username plugin for pragma, the talos owner user and keeping old tables; rejected a placeholder email for skull-king in favour of a username built from the name and id; asked for the old-table drop to be prepared on Friday 2026-12-25 (2026-12-19).
- [x] **Designer**: every sign-in, passkey and password screen keeps its layout, buttons and messages; each app maps Better Auth error codes to the messages it already has, in each locale (operator, 2026-12-19).

## Why

Four apps carry four hand-written account systems: three passkey stacks, four signed-cookie modules, two copies of an OAuth server of about 1,000 lines each, two password hash formats (measured by reading the code, see *Gemba*). Each fix lands four times or drifts. The operator wants one mechanism, Better Auth, so a fix or a new sign-in method lands once in `packages/shared/`.

- **Output metric**: a change to sign-in lands in one place. Measured out of band: the next auth fix touches `packages/shared/` and no app's own auth folder.
- **Input metrics**:
  - Every existing member signs in with the credential they already have: passkey, Google, or password. Zero re-enrolments, zero password resets.
  - Every assistant connector of pragma and talos keeps answering after the switch, with no reconnect.
  - Every migration in the repo passes `@aws/dsql-lint` and the trimmed local checker.

**Gemba** (read this session, 2026-12-19):

| App | Sign-in today | User id | Session | OAuth server |
|---|---|---|---|---|
| pragma | username + password (argon2id), passkey, shared-password recovery | uuid | stateless HMAC cookie + `session_epoch` | yes |
| skull-king | passkey only, guests play without account | uuid | stateless HMAC cookie, `SameSite=None` | no |
| talos | passkey only, single owner, bootstrap code, no user table | none | HMAC cookie over a `session` row | yes, consent needs a fresh passkey |
| last-loop-lepin | Google ID token, email + password (scrypt) | text (Google `sub` or uuid) | opaque id in `account_sessions` | no |

All three passkey apps store the credential ID as base64url text and the public key as raw COSE bytes (`bytea`), from `@simplewebauthn/server` 14. Better Auth's passkey plugin stores the same credential ID and the same COSE bytes as base64 text (read in `@better-auth/passkey` 1.7.31 source).

## Result

No screen changes. On the first visit after the merge, a member is signed out once, signs in the way they always have, and lands where they did before. Under the hood:

- Each app's API mounts one Better Auth instance built by a factory in `packages/shared/`.
- `@aws/dsql-lint` runs on every migration in pre-commit and CI, beside a local checker trimmed to the forms the AWS linter misses.
- **Audience:** members of the four apps, and the next maintainer.

## Use cases / edge cases

```mermaid
sequenceDiagram
  participant M as Member
  participant S as Site
  participant A as App API (Better Auth)
  participant D as DSQL
  Note over D: migration copies members, passkeys,<br/>password hashes, Google subjects,<br/>OAuth clients and grants into Better Auth tables
  M->>S: open app
  S->>A: sign in (passkey / Google / password)
  A->>D: find credential copied from the old table
  A-->>S: Better Auth session cookie
  Note over M,S: assistant connector
  S->>A: POST /oauth/token (old refresh token)
  A->>D: sha256(token) matches copied grant
  A-->>S: new access + refresh tokens
```

Happy path:
1. A pragma member signs in with username and password. The argon2id hash copied from `member_credential` verifies.
2. A pragma, skull-king or talos member signs in with their existing passkey. The copied credential verifies and the counter advances.
3. A last-loop-lepin runner signs in with Google. The copied Google `sub` finds their account, same id, same registrations.
4. A last-loop-lepin runner signs in with email and password. The copied scrypt hash verifies.
5. A claude.ai or Le Chat connector refreshes its token on pragma or talos. The copied grant redeems, rotates, and `/mcp` answers.

Edge cases:
- A pragma member recovers a password with the band's shared password. Still works.
- A password change in pragma ends the member's other sessions and assistant grants, as `session_epoch` does today.
- A Google sign-in on a last-loop-lepin password account removes the password, as today (`0014`).
- A last-loop-lepin organiser stays an organiser: the rule still reads `edition_settings.organiser_emails` and Google sign-in.
- A skull-king guest plays without an account. Unchanged.
- talos consent still asks for a fresh passkey, not the cookie.
- Deleting an account removes its passkeys. Better Auth does not, without a hook (measured, prototype `pk.ts.txt`).
- A replayed refresh token revokes its chain, as today (measured, prototype `oauth-flow.ts.txt`). Exception: a token already rotated before the switch is unknown to the new tables, because the old servers kept only the current hash, so its replay revokes nothing (read in the old schema by the plan, 2026-12-19).

Error cases:
- Better Auth returns an error code. Each API maps it to the error its site already reads, so the site shows the message it shows today for that case, in each locale its `i18n.setup.ts` declares, never Better Auth's English text.
- A copied passkey with a wrong relying-party ID fails. The RP ID and origin of each app stay as they are.
- A migration that DSQL rejects stops the preview deploy before prod.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Does Better Auth's Drizzle adapter work on DSQL? | prototype / give up | Works without foreign keys. Every flow passes on a foreign-key-free schema, and Better Auth deletes sessions and accounts in code (measured locally, prototype `flows.ts.txt`, 2026-12-19). Not yet applied on a real cluster; the first preview deploy is that check. |
| How to store Better Auth's `jsonb` and `text[]` fields, which DSQL rejects? | adapter provider hack / custom Drizzle column | A `jsonText` custom column stores both as JSON text; the adapter is untouched (measured, `oauth-schema.ts.txt`, 2026-12-19). |
| Do assistant connectors need reconnecting? | reconnect / copy grants | Copy. Better Auth's OAuth server accepts a custom token hash; with sha256 hex it redeems a refresh token our server issued, rotates it, and revokes the chain on replay (measured, `oauth-flow*.ts.txt`, 2026-12-19). |
| Do members re-enrol passkeys? | re-enrol / copy | Copy: same credential ID, COSE bytes re-encoded as base64 (read in both sources, 2026-12-19). |
| Do members reset passwords? | reset / custom verify | Custom verify: Better Auth's `password.verify` hook checks the stored argon2id and scrypt formats (read in `@better-auth/core` 1.7.31 types, 2026-12-19). |
| Two last-loop-lepin accounts share one email (Better Auth allows one account per email) | Google account keeps it / stop the migration and list pairs | The Google account keeps the email; the password account loses password sign-in, as its next Google sign-in already did (operator, 2026-12-19). |
| Which apps? | four / add borsouvertures | Four (operator, 2026-12-19). |
| One pull request or four? | one / per app | One (operator, 2026-12-19). |
| DSQL migration gate | keep ours / AWS linter / both | Both: `@aws/dsql-lint` primary; ours keeps only `jsonb`, `DROP COLUMN`, `ALTER COLUMN … NOT NULL/DEFAULT` and partial indexes, which the AWS linter passes but our deploys failed on. AWS rules `index_async` and `index_using` are muted because the migration runner rewrites those. The AWS linter alone caught Better Auth's `text[]` columns (measured, `lint-corpus/`, 2026-12-19). Operator asked for the linter, 2026-12-19. |
| Sign-out at the switch | everyone signs in once / bridge old cookies | Everyone signs in once; no temporary bridge to delete later (operator, 2026-12-19). |
| pragma username sign-in | Better Auth `username` plugin / switch to email | Username plugin: members see no change, and pragma emails are optional and not unique (operator, 2026-12-19). Better Auth's mandatory `email` field maps to a column named `login`, holding `<username>-<member id>`, never shown. |
| skull-king accounts have no email | placeholder email / username from name and id | No email. Better Auth requires a unique non-null `email` field (`required: true, unique: true` in `@better-auth/core` 1.7.31 `get-tables`), so it maps to a column named `username`, holding `<name>-<account id>`, never shown (operator rejected a placeholder email, 2026-12-19). |
| talos has no user row | synthetic owner user | One owner user created by the migration; passkeys and grants attach to it (operator, 2026-12-19). |

**Out of scope:** borsouvertures and banana-rush; email sending (no flow here sends mail); replacing the migration runner with `@aws/aurora-dsql-drizzle`; new sign-in methods.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-19T1234](../../../../adr/2026-12-19T1234-better-auth-carries-every-app-account.md) | Better Auth with Drizzle on DSQL: no foreign keys, `jsonText` columns, custom password verify, sha256 token hash for the OAuth provider. Supersedes the SimpleWebAuthn, pragma OAuth and talos OAuth ADRs for these apps. | Every app with accounts, archipel included, builds its instance from `packages/shared/`. |
| [ADR-2026-12-19T1235](../../../../adr/2026-12-19T1235-aws-dsql-lint-gates-migrations.md) | `@aws/dsql-lint` is the primary migration gate; the local script keeps the forms it misses. | Pre-commit and CI run both; the runner keeps its index rewrites. |

## Changes

### Types / domain model
```ts
// packages/shared: one factory, each app passes what differs.
type AccountHandlingOptions = {
  appName: string;              // relying-party name
  relyingPartyId: string;       // unchanged per app, e.g. 'talos.borso.fr'
  origin: string;
  database: DrizzleDatabase;    // the app's postgres-js Drizzle instance
  signInMethods: { passkey?: true; username?: true; emailPassword?: true; google?: GoogleOptions };
  legacyPasswordVerify?: (hash: string, password: string) => Promise<boolean>; // argon2id or scrypt
  oauthServer?: { scopes: string[]; consentPage: string };                   // pragma, talos
};
```

### Database changes
Per app, one migration adds the Better Auth tables (`auth_user`, `auth_session`, `auth_account`, `auth_verification`, `auth_passkey`, plus the `auth_oauth_*` tables in pragma and talos) without foreign keys, then one data migration copies the rows. The old tables stay until a later pull request drops them, so a rollback keeps every credential (operator, 2026-12-19). A scheduled task prepares that pull request on Friday 2026-12-25, after checking the merge happened and sign-in failures did not rise; the operator merges it. Shape: `prototype/oauth-migration.sql`.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| auth_user | part of the existing pragma member, skull-king account, last-loop-lepin account or talos owner: its sign-in side, same id | skull-king registration, last-loop-lepin sign-up and first Google sign-in; the migration for existing members and the talos owner | part of the existing member, same id, 2026-12-19 |
| auth_session | part of auth_user | every sign-in screen | part of the member, 2026-12-19 |
| auth_account | part of auth_user, one per sign-in method (password, Google) | sign-up, first Google sign-in, password change | part of the member, 2026-12-19 |
| auth_verification | part of a sign-in flow, short-lived challenge | passkey and assistant-connection screens | part of the sign-in flow, 2026-12-19 |
| auth_passkey | part of auth_user | passkey screens of pragma, skull-king and talos | part of the member, 2026-12-19 |
| auth_oauth_client | its own record | a connector registering (claude.ai, Le Chat) | own record, 2026-12-19 |
| auth_oauth_refresh_token, auth_oauth_access_token, auth_oauth_consent | part of auth_user and auth_oauth_client | the consent screen of pragma and talos | part of the member, 2026-12-19 |

Every Better Auth table carries the `auth_` prefix, because skull-king already has `account` and `passkey` tables and talos has `passkey` and `session`.

### Files to change
Found with `ls apps/{pragma,skull-king,talos,last-loop-lepin}/api/src/{auth,accounts,oauth,me}` and `rg -l simplewebauthn apps`; the plan lists them.

### Test strategy
- Unit tests at 100% on the new `*.utils.ts`: passkey row conversion, legacy hash verification, token hash, login identifier built from name and id.
- One back-end test per happy path and edge case above, run against the seeded local Postgres with a copied legacy row: legacy passkey assertion, legacy argon2id and scrypt sign-in, Google `sub` lookup, legacy refresh token redemption, replay revocation, account deletion removing passkeys.
- `/visual-validation` drives sign-in on each app's dev server with the seeded member. It proves the input metrics only.
- `/technical-validation` on the diff.
- The lint corpus in `prototype/lint-corpus/` becomes the test suite of the trimmed local checker.

## Production strategy

### Analytics
**Input metrics:** sign-in failures per method per app in the API logs, for one week after merge, against the week before. Any rise in passkey or legacy password failures is a defect. `/oauth/token` `invalid_grant` count per day on pragma and talos.

**Output metric:** the next auth change touches `packages/shared/` only. Checked by the operator at the next auth pull request.

### Zero-defect strategy
- `account.sign_in_failed` and `account.credential_copied` fields on the request's wide event when a sign-in fails. The first names the method (`password`, `passkey` or `google`), the second says whether the credential was copied before the switch, and the event's `service.name` names the app.
- An alarm on `invalid_grant` above the pre-merge daily count on pragma and talos.
- Rollback: the old tables stay, so reverting the code restores the old sign-in.
