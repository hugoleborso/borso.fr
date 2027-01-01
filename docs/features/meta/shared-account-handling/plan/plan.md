# Plan for shared account handling on Better Auth

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

The goal is that members of pragma, skull-king, talos and last-loop-lepin sign in with the credential they already hold, that assistant connectors keep their grants, and that the account mechanism lives once in `packages/shared/account-handling/`. The smallest change that meets it copies every credential into `auth_*` tables, puts Better Auth behind each app's existing routes, and routes only the OAuth endpoints to Better Auth's handler.

## How the apps reach Better Auth

Each app keeps its own HTTP routes and their response shapes. A controller calls `auth.api.<endpoint>({ body, headers, returnHeaders: true })` and copies the `set-cookie` headers onto its own response. Only `/oauth/*` requests reach `auth.handler`, rewritten to `/oauth2/*`.

Why this shape, measured by reading the sites:

- The four sites call typed `hc<AppRouter>` routes (`apps/pragma/site/src/lib/queries/auth.queries.ts:47`, `me.queries.ts:135`). Keeping the routes keeps every screen, every i18n key and every site test untouched. Only the two consent pages change, because Better Auth signs the authorization query and the page must forward it whole.
- Each app keeps rules Better Auth does not know: pragma's per-address rate limits and shared-password recovery, last-loop-lepin's per-email failure window, `must choose password` and Google takeover, talos's bootstrap code and last-passkey guard, skull-king's account created together with its first passkey. They stay in app services, which call Better Auth for verification and sessions.
- Accounts are created and deleted by app repositories, inside the app's own transaction, writing the shared `auth_*` tables. Better Auth sign-up is disabled (`emailAndPassword.disableSignUp`), and `user.deleteUser` stays disabled, so no Better Auth path can create or delete a member behind an app rule.

Spec departures this shape causes are listed under *Open questions / unknowns* and in the hand-off report.

## Data shape

### Shared tables, `packages/shared/account-handling/account-handling.schema.ts`

Every column follows `oauth-schema.ts.txt`, with three changes. No `.references()` (DSQL has no foreign keys). No `.defaultNow()` (the `migrations.audit.test.ts` of each app refuses `DEFAULT now()`, and Better Auth writes `createdAt` itself). Every `jsonb` and `text[]` field uses the `jsonText` custom type, stored as `text`. Uniques that a copy statement's `ON CONFLICT` relies on are inline `.unique()` constraints, created with the table, never an async index that may still be building when the copy runs.

| Table | Columns (Drizzle key → SQL type) | Uniques | Indexes (async through the runner) |
|---|---|---|---|
| `auth_session` | id text PK, expiresAt timestamp, token text, createdAt, updatedAt, ipAddress text, userAgent text, userId text | token | user_id |
| `auth_account` | id text PK, accountId text, providerId text, userId text, accessToken, refreshToken, idToken text, accessTokenExpiresAt, refreshTokenExpiresAt timestamp, scope text, password text, createdAt, updatedAt | none | user_id, (provider_id, account_id) |
| `auth_verification` | id text PK, identifier text, value text, expiresAt, createdAt, updatedAt | none | identifier |
| `auth_passkey` | id text PK, name text, publicKey text (standard base64 of COSE bytes), userId text, credentialID text, counter integer, deviceType text, backedUp boolean, transports text (comma list), createdAt timestamp, aaguid text | credential_id | user_id |
| `auth_oauth_client` | the 37 columns of `oauthClient` in the prototype; scopes, clientCredentialsScopes, contacts, redirectUris, postLogoutRedirectUris, grantTypes, responseTypes, metadata as `jsonText` | client_id | user_id |
| `auth_oauth_resource` | as `oauthResource`; allowedScopes, customClaims, metadata as `jsonText` | identifier | none |
| `auth_oauth_client_resource` | as `oauthClientResource` | none | client_id, resource_id |
| `auth_oauth_refresh_token` | as `oauthRefreshToken`; resources, requestedUserInfoClaims, confirmation, scopes as `jsonText` | token | client_id, session_id, user_id, authorization_code_id |
| `auth_oauth_access_token` | as `oauthAccessToken`; same `jsonText` fields | token | client_id, session_id, user_id, authorization_code_id, refresh_id |
| `auth_oauth_consent` | as `oauthConsent` | none | client_id, user_id |
| `auth_oauth_client_assertion` | id text PK, expiresAt | none | none |
| `auth_signing_secret` | id integer PK (always 1), secret text, createdAt timestamp | PK | none |

The schema module exports the tables and `authUserBaseColumns()`, which returns id, name, emailVerified, image, createdAt and updatedAt. Each app builds its own `auth_user` from it, because the column that carries Better Auth's mandatory `email` field differs per app.

`auth_signing_secret` replaces four different key sources (pragma `app_config.hmac_key`, skull-king `app_secret`, talos SSM `session-hmac`, last-loop-lepin none). The first request claims a random 32-byte secret with `INSERT ... ON CONFLICT DO NOTHING RETURNING` then `SELECT`, the pattern `claimHmacKey` already uses in `apps/skull-king/api/src/accounts/accounts.repository.ts:38`. It needs no operator secret and no SSM write. A preview claims its own.

### `auth_user` per app

| App | Better Auth `email` field maps to | Extra columns | `id` |
|---|---|---|---|
| pragma | `login` text unique, holding `<username>-<member id>`, never shown | `username` text unique, `display_username` text (username plugin) | member uuid as text |
| skull-king | `username` text unique, holding `<name>-<account id>`, never shown | none | account uuid as text |
| talos | `login` text unique, holding `owner` | none | `owner` (one row, constant `TALOS_OWNER_USER_ID`) |
| last-loop-lepin | `email` text unique, lowercased | `must_choose_password` boolean (Better Auth `user.additionalFields`, `input: false`) | account text id (Google `sub` or uuid) |

New rows get ids from `advanced.database.generateId: () => randomUUID()`. pragma's `passkeyIdParamSchema` is `z.guid()` and talos's `passkeyIdSchema` is `z.uuid()`, so Better Auth's default 32-character ids would make a new passkey impossible to rename or delete.

### What each copy writes

Copied rows carry deterministic ids, so a re-run of the copy finds them and `ON CONFLICT DO NOTHING` skips them. A copied passkey keeps `aaguid` NULL, and a copied account id starts with `copied:`. Better Auth always writes an `aaguid` string on a new registration (`@better-auth/passkey` 1.7.31 `index.mjs:453` and `493`), so both markers tell a copied credential from a new one in the failure log.

| App | Source | Target row |
|---|---|---|
| pragma | `member_credential` ⋈ `member` | `auth_user` (id member_id, name first_name, login username-member_id, username, display_username username, created_at, updated_at = created_at) |
| pragma | `member_credential` | `auth_account` (id `copied:password:<member_id>`, account_id member_id, provider_id `credential`, password password_hash) |
| pragma | `member_passkey` | `auth_passkey` (id old uuid, name label, public_key `replace(encode(public_key, 'base64'), E'\n', '')`, credential_id, counter sign_counter, transports `translate(transports, '[]"', '')`, device_type `multiDevice`, backed_up false, aaguid NULL) |
| pragma | `assistant_client` | `auth_oauth_client` (id and client_id old id, name, redirect_uris old JSON text, token_endpoint_auth_method `none`, grant_types `["authorization_code","refresh_token"]`, response_types `["code"]`, scopes `["pragma","offline_access"]`, require_pkce true, created_at) |
| pragma | `assistant_grant` | `auth_oauth_refresh_token` (id grant id, token refresh_token_hash, client_id, user_id member_id, scopes `["pragma","offline_access"]`, resources `["<issuer>/mcp"]`, expires_at refresh_expires_at, created_at, auth_time created_at) |
| pragma | `assistant_grant` | `auth_oauth_access_token` (id `copied:access:<grant id>`, token access_token_hash, refresh_id grant id, expires_at access_expires_at, same client, user, scopes, resources) |
| pragma | `assistant_grant` | `auth_oauth_consent` (id grant id, client_id, user_id, scopes) |
| pragma | constant | `auth_oauth_resource` (id `copied:resource:mcp`, identifier `<issuer>/mcp`, name `pragma`) |
| skull-king | `account` | `auth_user` (id, name, username name-id) |
| skull-king | `passkey` | `auth_passkey` (id credential_id, public_key as above, user_id account_id, counter, transports '', aaguid NULL) |
| talos | constant | `auth_user` (id `owner`, name `owner`, login `owner`) |
| talos | `passkey` | `auth_passkey` (id old uuid, user_id `owner`, transports from JSON) |
| talos | `oauth_client`, `oauth_grant` | as pragma, user_id `owner`, scopes `["talos","offline_access"]` |
| last-loop-lepin | `accounts` | `auth_user` (id, name display_name, email `lower(email)`, must_choose_password from `password_credentials` or false). Google accounts first, password accounts in a second statement |
| last-loop-lepin | `accounts` with google_subject | `auth_account` (id `copied:google:<sub>`, account_id google_subject, provider_id `google`) |
| last-loop-lepin | `password_credentials` | `auth_account` (id `copied:password:<account_id>`, account_id account_id, provider_id `credential`, password password_hash), only where an `auth_user` row with that id exists |

A migration cannot read `OAUTH_ISSUER`, and a preview's issuer differs from production's. The copy migration writes the resource row for the production issuer, so production redeems copied grants from the first request. Each instance also runs `ensureOAuthResource(database, <OAUTH_ISSUER>/mcp, name)` once when it is built, an idempotent insert that gives a preview its own row.

The `encode` newline strip is load-bearing. Postgres wraps base64 at 76 characters (measured on the local Postgres 16: the newline sits at position 77 for a 77-byte key), and Better Auth's `base64.decode` throws `Invalid Base64 character` on a newline (measured with `@better-auth/utils` from the prototype install). Without the strip, every copied passkey whose COSE key exceeds 57 bytes fails.

### Migrations

| App | Schema migration | Copy migration |
|---|---|---|
| pragma | `0037_better_auth_tables.sql` | `0038_copy_accounts_into_better_auth.sql` |
| skull-king | `0008_better_auth_tables.sql` | `0009_copy_accounts_into_better_auth.sql` |
| talos | `0005_better_auth_tables.sql` | `0006_copy_accounts_into_better_auth.sql` |
| last-loop-lepin | `0015_better_auth_tables.sql` | `0016_copy_accounts_into_better_auth.sql` |

Numbers are the next free ones on this branch (measured with `ls`). Each implementer fetches `main` first and takes the next free number if `main` moved; `check-numbered-sequences.sh` refuses a shared number.

- The schema migration comes from `pnpm --filter <app> run db:generate`. Every statement sits behind its own `--> statement-breakpoint`. The runner adds `IF NOT EXISTS`, `ASYNC` and strips `USING` (`infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts`).
- The copy migration comes from `drizzle-kit generate --custom --name copy_accounts_into_better_auth`, then is filled by hand. One `INSERT ... SELECT ... ON CONFLICT DO NOTHING` per statement, each behind a breakpoint, each its own autocommit transaction on DSQL. No DDL in it. Re-running it inserts nothing new.
- Row counts are small where measured: pragma has 5 members (measured, `APP=pragma scripts/db-read.sh "SELECT count(*) AS members FROM member"`). The reader refuses `member_credential`, `member_passkey`, `assistant_grant` and last-loop-lepin `accounts`, so the other counts are unknown. DSQL caps the rows one transaction may write; that cap is unknown here and must be looked up in the AWS quota page before the last-loop-lepin copy, the only one whose size is not bounded by a band or one owner.
- Old tables stay, and their Drizzle definitions stay exported from each schema barrel, so a later `db:generate` emits no `DROP TABLE`. The 2026-12-25 pull request drops them: pragma `member_credential`, `member_passkey`, `webauthn_challenge`, `assistant_client`, `assistant_authorization_code`, `assistant_grant`; skull-king `passkey`, `webauthn_challenge`, `app_secret`; talos `passkey`, `webauthn_challenge`, `session`, `oauth_client`, `oauth_authorization_code`, `oauth_grant`; last-loop-lepin `account_sessions`, `password_credentials`. Kept: pragma `app_config` (shared password) and both `auth_attempt` tables (rate limits). last-loop-lepin `accounts.google_subject` and `accounts.sign_in_method` cannot be dropped (DSQL has no `DROP COLUMN`), so the code stops reading and writing them in this pull request.

### Previews

The runner applies the migrations production has, copies production rows, then applies the new migrations (`infra/cdk/src/internal/migration-runner/index.ts:124-140`, `215-226`). So on the first preview of this branch the copy migration reads the preview's clone of the old tables. After the merge, production holds `auth_*` tables and each preview clones them, so each needs a decision.

| App | `tablesToReplace` (preview shares prod credential) | `tableBlocklist` (preview starts empty) | Prod reader blocklist adds |
|---|---|---|---|
| pragma | `auth_account` (as `member_credential` today) | `auth_session`, `auth_verification`, `auth_passkey`, `auth_signing_secret`, every `auth_oauth_*` | every `auth_*` table |
| skull-king | none (no clone today) | none | none (no reader) |
| talos | none (no preview) | none | none (no reader) |
| last-loop-lepin | none | every `auth_*` table (as `accounts` today) | every `auth_*` table |

`listUndecidedCredentialTables` in `infra/cdk/src/internal/migration-runner/clone-from-schema.utils.ts:61` knows only `app_config` and `admin_credentials`. It gains `auth_account`, `auth_session`, `auth_passkey`, `auth_verification`, `auth_signing_secret`, `auth_oauth_refresh_token` and `auth_oauth_access_token`, so a future app that clones production cannot forget them. That lesson ships as the gate, not as a doc line.

## Shared factory API, `packages/shared/account-handling/`

```ts
// account-handling.adapter.ts
export interface AccountHandlingOptions<Plugins extends readonly BetterAuthPlugin[]> {
  readonly appName: string;                       // relying-party name, unchanged per app
  readonly baseUrl: string;                       // pragma/talos: OAUTH_ISSUER; others: API origin
  readonly trustedOrigins: readonly string[];     // site origins allowed to post with a cookie
  readonly database: PostgresJsDatabase<Record<string, unknown>>;
  readonly tables: AccountHandlingTables;         // app auth_user + shared tables, keyed by Better Auth model
  readonly emailField: 'email' | 'login' | 'username';
  readonly session: {
    readonly cookieName: string;                  // pragma_session, skull_king_session, talos_session, lastloop_session
    readonly lifetimeSeconds: number;             // 30 days in all four apps today, moved from the deleted cookie modules
    readonly sameSite: 'strict' | 'lax' | 'none';
    readonly secure: boolean;
  };
  readonly passwordHashing?: {                    // app-native format for verify AND new hashes
    readonly hash: (password: string) => Promise<string>;
    readonly verify: (input: { hash: string; password: string }) => Promise<boolean>;
    readonly minLength: number;
    readonly maxLength: number;
  };
  readonly socialProviders?: { readonly google?: { readonly clientId: string } };
  readonly userAdditionalFields?: Record<string, DBFieldAttribute>;
  readonly plugins: Plugins;                      // built with the builders below
}
export function createAccountHandling<Plugins extends readonly BetterAuthPlugin[]>(
  options: AccountHandlingOptions<Plugins>,
): () => Promise<AccountHandling<Plugins>>;      // memoised; reads auth_signing_secret on first call

export function buildPasskeyPlugin(options: {
  readonly relyingPartyId: string;                // unchanged per app
  readonly origins: readonly string[];            // talos dev: prod + http://localhost:5180
  readonly userVerification: 'preferred' | 'required';
  readonly registration:
    | { readonly kind: 'session' }                // pragma
    | { readonly kind: 'resolved';                // skull-king, talos
        readonly resolveUser: ResolvePasskeyUser;
        readonly afterVerification: AfterPasskeyVerification };
}): BetterAuthPlugin;

export function buildUsernamePlugin(options: {
  readonly isValidUsername: (username: string) => boolean;   // pragma usernameSchema
  readonly minLength: number; readonly maxLength: number;
}): BetterAuthPlugin;

export function buildOAuthServerPlugin(options: {
  readonly scopes: readonly string[];             // ['pragma'] or ['talos']; offline_access is added
  readonly consentPage: string;                   // site /oauth/consent, also the login page
  readonly accessTokenLifetimeSeconds: number;    // pragma 3600 from token.core.ts; talos its constant
  readonly refreshTokenLifetimeSeconds: number;   // pragma 90 days from token.core.ts; talos its constant
}): BetterAuthPlugin;
```

`account-handling.core.ts` holds `buildBetterAuthOptions(options, secret)`, the pure assembly of the Better Auth options object, at 100% coverage. It fixes for every app:

- `basePath: '/'`, so `ctx.context.baseURL` equals the issuer (`better-auth/dist/utils/url.mjs:46` returns the bare origin for `/`). The OAuth provider uses `ctx.context.baseURL` as `iss` when the JWT plugin is off (`authorize-J-KKLn2h.mjs:8559-8566`); with the default `/api/auth` every `iss` would change.
- `session.freshAge: 0` (`session.mjs:340` skips the check). Without it, a member whose session is older than one day could not add a passkey, because `freshSessionMiddleware` guards passkey registration (`@better-auth/passkey` `index.mjs:172`).
- `session.disableSessionRefresh: true`, so a session ends when it ends today, with no rolling extension.
- `rateLimit.enabled: false`. The in-memory limiter counts per Lambda instance. The apps keep their database buckets.
- `emailAndPassword.disableSignUp: true`, `user.deleteUser.enabled: false`, `accountLinking.enabled: false`.
- `advanced.database.generateId: randomUUID`, `advanced.cookies.session_token.name: session.cookieName`, `advanced.defaultCookieAttributes` from `session`.
- `oauthProvider({ disableJwtPlugin: true, storeTokens: { hash: hashTokenHex }, allowDynamicClientRegistration: true, allowUnauthenticatedClientRegistration: true, loginPage: consentPage, consentPage, clientRegistrationDefaultScopes: [...scopes, 'offline_access'] })`.

Other shared modules, each with its sibling test:

| File | Exports | Used by |
|---|---|---|
| `account-handling.schema.ts` | shared tables, `jsonText`, `authUserBaseColumns` | all four schema barrels |
| `signing-secret.repository.ts` | `claimSigningSecret(database)`, retried with `retryingConflictAborts` | the factory |
| `oauth-resource.repository.ts` | `ensureOAuthResource(database, identifier, name)` | pragma, talos |
| `oauth-bearer.repository.ts` | `findAccessTokenOwner(database, token, now)` returns the user id of a live, unrevoked access token, or null | pragma `requireBearerSession`, talos `bearer-grant.middleware.ts` |
| `oauth-path-alias.utils.ts` | `toBetterAuthOAuthRequest(request)`: maps `/oauth/{authorize,token,register,revoke}` to `/oauth2/*`, adds `offline_access` to an authorize `scope` and a register `scope` that lack it | pragma, talos |
| `token-hash.utils.ts` | `hashTokenHex(token)`, sha256 hex | the factory, `oauth-bearer.repository.ts` |
| `login-identifier.utils.ts` | `buildLoginIdentifier(name, id)` returns `<name>-<id>` | pragma, skull-king |
| `account-handling-error.utils.ts` | `readAccountHandlingErrorCode(error)` returns Better Auth's `body.code` or null, parsed with zod | all four |
| `registration-context.adapter.ts` | an `AsyncLocalStorage` that carries the registration input from a controller into `resolveUser` and `afterVerification` | skull-king, talos |
| `copied-credential.utils.ts` | `isCopiedPasskey({ aaguid })`, `isCopiedAccount({ id })`, `COPIED_ID_PREFIX` | all four failure logs |

`packages/shared/package.json` gains the subpath exports, `better-auth`, `@better-auth/passkey`, `@better-auth/oauth-provider` (pinned `1.7.31` in the root catalog), `drizzle-orm` and `postgres` (`catalog:`). `tsconfig.json` and `vitest.config.ts` include `account-handling/**`. Apps import only `@borso/shared/account-handling/*`, so no app `package.json` names `better-auth`.

## OAuth path aliasing, pragma and talos

| Public URL (unchanged) | Handled by | Notes |
|---|---|---|
| `GET /.well-known/oauth-authorization-server`, `/oauth-protected-resource`, `/oauth-protected-resource/mcp` | the app's existing discovery router and `describeAuthorizationServer` | Same document as before the switch, so clients see no change. Better Auth's own metadata is not served. |
| `GET /oauth/authorize` | alias → `auth.handler` at `/oauth2/authorize` | `offline_access` appended to `scope`. With no session (pragma and talos cookies are `SameSite=Strict`, so a navigation from claude.ai carries none), Better Auth redirects to `loginPage`, which is the consent page. |
| `POST /oauth/token` | alias → `/oauth2/token` | talos: an `invalid_grant` whose presented token hash matches a revoked `auth_oauth_refresh_token` row is reported as a replay, as `reportFailure` does today. pragma: every `invalid_grant` is reported with the `oauth.client` tag. |
| `POST /oauth/register` | app rate limit and redirect-URI check, then alias → `/oauth2/register` | `offline_access` appended to `scope`. talos runs its client sweep first, on `auth_oauth_client` rows with no refresh token. |
| `POST /oauth/revoke` | alias → `/oauth2/revoke` | |
| `GET/POST /api/oauth/consent` (pragma), `POST /api/oauth/consent/options|approval` (talos) | app route → `auth.api.oauth2Consent({ body: { accept, oauth_query }, headers })` | The site sends the raw query it received as `oauthQuery`. talos first checks its own consent assertion. |
| `GET/DELETE /api/assistant-grants` | app route on `auth_oauth_refresh_token` ⋈ `auth_oauth_client` | A grant is one refresh-token chain. Revoke deletes its refresh and access tokens. |
| `/mcp` | app bearer middleware → `findAccessTokenOwner` | Access tokens are opaque: `isJwtAccessToken = audienceClaim && !disableJwtPlugin` (`authorize-J-KKLn2h.mjs:2140`). |

Consent assertion in talos stays its own. Better Auth's passkey plugin reads `requireUserVerification` from one instance-wide `authenticatorSelection.userVerification` (`@better-auth/passkey` `index.mjs:579`), and talos asks `preferred` at sign-in and `required` at consent (`apps/talos/api/src/auth/auth.core.ts:43-46`). talos keeps `@simplewebauthn/server` for that one ceremony, reading `auth_passkey` and storing the challenge in `auth_verification` through `(await auth.$context).internalAdapter`. A successful assertion writes a single-use verification row bound to the session; a `before` hook on `/oauth2/consent` refuses a consent without one.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q Drizzle on DSQL | No foreign keys, adapter untouched | `account-handling.schema.ts` has no `.references()`; adapter `drizzleAdapter(db, { provider: 'pg', schema })` with `transaction` left at its default `false` (`@better-auth/drizzle-adapter` `index.mjs:565`) | `grep -n "references(" packages/shared/account-handling/` prints nothing. First preview deploy of pragma and skull-king applies the schema on a real cluster. |
| Q jsonb and text[] | `jsonText` custom column | `account-handling.schema.ts` | `dsql-lint` on each `00xx_better_auth_tables.sql` reports only the muted `index_async` and `index_using` (measured on the prototype schema: 19 of each, nothing else) |
| Q connectors | Copy grants, sha256 hex | copy migrations; `buildOAuthServerPlugin` passes `storeTokens.hash: hashTokenHex` | back-e2e "redeems a refresh token issued before the switch" passes in pragma and talos |
| Q passkeys | Copy, same credential id, COSE as base64 without newlines | copy migrations | back-e2e "signs in with a passkey registered before the switch" passes with a 77-byte and an RS256 key |
| Q passwords | Custom verify, app-native hash | pragma `password-hash.utils.ts` (argon2id, moved from `credentials.service.ts:26-66` and `auth.service.ts:8-28`), last-loop-lepin `password-hash.utils.ts` (scrypt, unchanged) passed as `passwordHashing` | back-e2e "signs in with a password hashed before the switch" in pragma and last-loop-lepin |
| Q apps | Four apps | slices below | `grep -rln "better-auth\|account-handling" apps/borsouvertures apps/banana-rush` prints nothing |
| Q one PR | One pull request | five slices, one branch | (process) |
| Q DSQL gate | `@aws/dsql-lint` primary, local checker trimmed | `scripts/check-migration-sql-dsql-lint.ts` (runs the binary with `--format json`, drops `index_async` and `index_using`, fails on the rest; the CLI has no rule switch, measured with `dsql-lint --help` and the binary's strings); `scripts/gates/migration-sql-dsql-compat.gate.ts` keeps `jsonb`, `DROP COLUMN`, `ALTER COLUMN ... SET/DROP NOT NULL`, `ALTER COLUMN ... SET/DROP DEFAULT`, adds partial `CREATE INDEX ... WHERE`, inline `REFERENCES` and two DDL statements in one breakpoint chunk, drops `ADD COLUMN NOT NULL/DEFAULT`, `ALTER COLUMN TYPE`, `ADD CONSTRAINT` (the AWS linter flags those); `.husky/pre-commit` and `.github/workflows/ci.yml` run both | the corpus suite below passes; every existing migration passes both |
| Q sign-out at switch | Everyone signs in once | old cookie names kept; Better Auth reads an old cookie as no session | back-e2e "an old session cookie reads as signed out" per app |
| Q pragma username | Username plugin, email field on `login` | pragma `account-handling.adapter.ts`, `buildUsernamePlugin({ isValidUsername: usernameSchema.safeParse(...).success })` | back-e2e "signs in with a username holding a dash" (the plugin's default validator refuses `-`, pragma's pattern allows it) |
| Q skull-king no email | Email field on `username` column | skull-king `auth_user`; `buildLoginIdentifier(name, id)` | back-e2e registration writes `username = <name>-<id>` |
| Q talos owner | One owner user | copy migration inserts `owner`; bootstrap registration resolves to it | back-e2e "registers the first passkey with the bootstrap code" |
| Use case 1 | pragma username + password | `auth.controller.ts` `/login` → rate limit → `auth.api.signInUsername` | back-e2e |
| Use case 2 | Passkey sign-in, counter advances | pragma `passkey.service.ts`, skull-king `accounts.service.ts`, talos `auth.service.ts` → `auth.api.generatePasskeyAuthenticationOptions` / `verifyPasskeyAuthentication` | back-e2e asserts `auth_passkey.counter` rose |
| Use case 3 | last-loop-lepin Google | `auth.service.ts` verifies the token with `google-identity.adapter.ts`, ensures the account (create, takeover, refresh) in one repository transaction, then `auth.api.signInSocial({ body: { provider: 'google', idToken: { token } } })` | back-e2e "keeps the account id of a Google sign-in made before the switch" |
| Use case 4 | last-loop-lepin email + password | `password-account.service.ts`: failure window → `auth.api.signInEmail` → failure count on refusal | back-e2e |
| Use case 5 | Connector refresh | alias `/oauth/token` | back-e2e in pragma and talos |
| Edge shared-password recovery | Still works | pragma `/api/auth/recover-password`: verify `app_config` hash, set the new hash on `auth_account`, delete the member's sessions and grants, then `auth.api.signInUsername` with the new password for the cookie | existing test "drops the sessions the member had open elsewhere when they recover" passes |
| Edge password change | Ends other sessions and grants | pragma `me.service.ts` → `auth.api.changePassword({ revokeOtherSessions: true })`, then `deleteGrantsOfMember` | existing tests "changes a password, keeps that member signed in here and drops their other browsers" and "ends every grant of a member who changes password" pass |
| Edge Google takeover | Password removed | last-loop-lepin auth repository transaction deletes the `credential` account and sessions, inserts the `google` account, keeps the id | existing test "takes a password account over on a Google sign-in for its email, and keeps its id" passes |
| Edge organiser | Rule unchanged | `auth.service.ts` reads `edition_settings.organiser_emails` and whether the user holds a `google` account in `auth_account` instead of `accounts.sign_in_method` | existing organiser tests pass |
| Edge guests | Unchanged | skull-king `account-session.middleware.ts` sets `accountId` null when `getSession` answers null | existing guest game tests pass |
| Edge talos consent | Fresh passkey | talos consent assertion above | existing test "issues one code when one consent assertion is sent twice at once" passes |
| Edge account deletion | Passkeys go with the account | pragma `credentials.repository.ts` `deleteCredentialsForMember(executor, memberId)` deletes `auth_passkey`, `auth_account`, `auth_session`, `auth_oauth_*` and `auth_user` rows in the member-deletion transaction | existing tests "deletes a member credential with the member it belongs to" and "deletes the grants and pending codes of a deleted member" pass |
| Edge replay | Revokes the chain | Better Auth rotation (`oauth-flow.ts.txt`) | talos "rotates the refresh token, and a replay of the old one revokes the grant and is reported" passes |
| Error codes | Same messages, every locale | each app's `account-handling-error.core.ts` maps Better Auth codes to the error strings its site already reads (`invalid-credentials`, `passkey-verification-failed`, `auth denied` reasons) | `git diff --stat origin/main -- 'apps/*/site/src/i18n'` prints nothing |
| Error RP ID | Unchanged | each instance reads the same variables (`WEBAUTHN_RELYING_PARTY_ID`, `WEBAUTHN_ORIGIN`, `TALOS_RP_ID`) | cdk snapshot diff shows no change to those variables |
| Error migration rejected | Stops preview before prod | runner unchanged; Lambda now depends on the schema resource (risk register) | preview deploy log |
| Records | `auth_*` tables | schema above | each table appears in its app's schema barrel |
| Changes → Files | listed per slice | slices below | `git diff --name-only` inside each slice's ownership |
| Test strategy | units at 100%, back-e2e per behaviour | tests table below | coverage gate in CI |
| Analytics | Failures per method | each sign-in controller adds `addWideEventFields({ 'account.sign_in_failed': method, 'account.credential_copied': isCopied })` on refusal | back-e2e reads the wide event in one failure test per app |
| Zero-defect alarm | `invalid_grant` above baseline | `reportFailure` already sends each refusal to error tracking with `oauth.client`; the alert rule is a third-party console change, so it goes to `docs/operator-backlog/sentry-alert-on-assistant-token-refusals.md` | backlog file exists in the PR |
| Rollback | Old tables stay | no drop in this PR | `grep -c "DROP TABLE" apps/*/api/src/database/migrations/00{05,06,08,09,15,16,37,38}_*.sql` prints 0 for each |
| 2026-12-25 drop | Scheduled task prepares it | the main session creates it after the merge, naming the tables listed under *Migrations* | (out of scope for the implementers) |
| ADRs | two new, three superseded | `docs/adr/<UTC>-better-auth-carries-every-app-account.md`, `docs/adr/<UTC>-aws-dsql-lint-gates-migrations.md`; status lines of `2026-09-14T1904`, `2026-10-23T0228`, `2026-11-29T1244` | files exist; `check-adr-numbers-resolve.sh` passes |
| Out of scope | borsouvertures, banana-rush, email, runner replacement, new methods | (out of scope) | |

## Slices and file ownership

Five slices with disjoint files. The shared slice lands first in the branch; the four app slices start from it in parallel. Each app slice builds against the shared API above, so it can start from the interface before the shared tests are green. Each agent logs friction with `scripts/kaizen.sh log --from <slice> --where "<command, URL or file:line>" "<what it saw>"`.

### Slice S, shared (owner: `shared`)

| File | Action |
|---|---|
| `packages/shared/account-handling/*` (the modules above, each with its `.test.ts`) | add |
| `packages/shared/package.json`, `tsconfig.json`, `vitest.config.ts`, `stryker.config.js` | change |
| `pnpm-workspace.yaml` catalog (`better-auth`, `@better-auth/passkey`, `@better-auth/oauth-provider` at `1.7.31`, `@aws/dsql-lint` at `0.2.22`), root `package.json` devDependency `@aws/dsql-lint`, `pnpm-lock.yaml` | change, lockfile committed once by the main session |
| `scripts/check-migration-sql-dsql-lint.ts` + `.test.ts` | add |
| `scripts/gates/migration-sql-dsql-compat.gate.ts` + `.test.ts` | change |
| `scripts/dsql-migration-corpus/*.sql` (the 18 prototype files plus `alter-column-type`, `add-unique`, `text-array`, `add-jsonb`, `set-not-null`, `drop-default`) | add |
| `.husky/pre-commit`, `.github/workflows/ci.yml` | change |
| `infra/cdk/src/internal/migration-runner/clone-from-schema.utils.ts` + test | change (credential table list) |
| `infra/cdk/src/constructs/previewable-app.ts` + test | change (API handler depends on the schema resource) |
| `docs/adr/<UTC>-better-auth-carries-every-app-account.md`, `docs/adr/<UTC>-aws-dsql-lint-gates-migrations.md` | add |
| `docs/adr/2026-09-14T1904-*`, `2026-10-23T0228-*`, `2026-11-29T1244-*` | change (superseded for these apps) |
| `docs/knowledge/dsql-postgres-compat-gaps.md`, `docs/standards/12-linting-and-gates.md` | change |
| `docs/operator-backlog/sentry-alert-on-assistant-token-refusals.md` | add |

### Slice P, pragma (owner: `pragma`)

| File | Action |
|---|---|
| `api/src/auth/account-handling.adapter.ts` | add (pragma instance: username, passkey `session`, OAuth server) |
| `api/src/auth/account-handling-error.core.ts` + test | add |
| `api/src/auth/password-hash.utils.ts` + test | add |
| `api/src/auth/auth.controller.ts` + test | change |
| `api/src/auth/auth.repository.ts`, `auth.service.ts` | change (rotate deletes every `auth_session`; bootstrap unchanged) |
| `api/src/auth/credentials.repository.ts` + test, `credentials.service.ts`, `credentials.schema.ts` | change (auth tables; old table defs kept) |
| `api/src/auth/member-session.middleware.ts` | change (`getSession`; names `requireMemberSession`, `readMemberId`, `rememberMemberId` kept, so the 25 controllers that import them do not change) |
| `api/src/auth/passkey.service.ts` | change |
| `api/src/auth/member-session.core.ts`, `session-cookie.utils.ts`, `passkey.adapter.ts`, `passkey.core.ts` and their tests | delete |
| `api/src/auth/INVARIANTS.md`, `api/src/oauth/INVARIANTS.md` | change (Held by titles that move) |
| `api/src/me/me.controller.ts` + test, `me.service.ts` | change |
| `api/src/oauth/oauth.controller.ts` + test, `oauth.service.ts`, `oauth.repository.ts`, `oauth.types.ts`, `oauth.schema.ts`, `oauth.core.ts` + test, `bearer-session.middleware.ts` | change |
| `api/src/oauth/token.core.ts` + test | change (keeps `readBearerToken`, `buildBearerChallenge`) |
| `api/src/oauth/token.service.ts` | delete |
| `api/src/app.ts` | change (alias routes) |
| `api/src/database/schema.ts`, `migrations/0037_*.sql`, `migrations/0038_*.sql` | change, add |
| `api/src/__test/test-seed.service.ts`, `test/auth-utils.ts`, `test/mcp-utils.ts`, `test/dev-database.setup.ts` | change |
| `cdk/lib/stack.ts`, `cdk/test/stack.test.ts` + snapshot | change |
| `docs/adr/2026-08-09T1654-pragma-previews-clone-production.md` | change (rows must match the stack, `check-coupled-lists.sh`) |
| `site/src/routes/oauth/consent.core.ts` + test, `ConsentPage.tsx`, `site/src/lib/queries/assistant-grants.queries.ts` + test | change (forward the raw query) |
| `package.json` | change (drop `@simplewebauthn/server`) |
| `VOCABULARY.md` | change (`Lives in` table names) |

### Slice K, skull-king (owner: `skull-king`)

| File | Action |
|---|---|
| `api/src/accounts/account-handling.adapter.ts` | add (passkey `resolved`, `SameSite=None`) |
| `api/src/accounts/account-handling-error.core.ts` + test | add |
| `api/src/accounts/accounts.controller.ts` + test, `accounts.service.ts`, `accounts.repository.ts`, `accounts.schema.ts` | change |
| `api/src/accounts/account-session.middleware.ts` | change |
| `api/src/accounts/passkey.adapter.ts`, `passkey.core.ts`, `session-cookie.utils.ts` and tests | delete |
| `api/src/accounts/INVARIANTS.md` | change |
| `api/src/database/schema.ts`, `migrations/0008_*.sql`, `migrations/0009_*.sql` | change, add |
| `test/*-utils.ts`, `test/dev-database.setup.ts` | change |
| `package.json`, `VOCABULARY.md` | change |

Registration keeps "an account is created only together with its first passkey". The controller runs `auth.api.verifyPasskeyRegistration({ body: { response, createSession: true } })` inside `registrationContext.run({ name, icon, color })`. `afterVerification` inserts `auth_user` and `account` in one repository transaction and records the id in the context. If the verify call throws afterwards, the controller deletes both rows in one transaction. The existing test "creates no account when its first passkey cannot be stored" holds it.

### Slice T, talos (owner: `talos`)

| File | Action |
|---|---|
| `api/src/auth/account-handling.adapter.ts` | add (passkey `resolved` with `preferred`, OAuth server) |
| `api/src/auth/account-handling-error.core.ts` + test | add |
| `api/src/auth/consent-assertion.service.ts` | add (the `required` assertion above) |
| `api/src/auth/auth.controller.ts` + test, `auth.service.ts`, `auth.repository.ts`, `auth.schema.ts`, `auth.core.ts` + test | change |
| `api/src/auth/session.middleware.ts` | change (`requireSession` name kept for the 20 controllers that import it) |
| `api/src/auth/session.core.ts`, `session-cookie.utils.ts`, `passkey.adapter.ts` and tests | delete |
| `api/src/auth/passkey.core.ts` + test | change (keeps what the consent assertion reads) |
| `api/src/auth/INVARIANTS.md`, `api/src/oauth/INVARIANTS.md` | change |
| `api/src/oauth/*` (same set as pragma) | change; `token.service.ts` delete |
| `api/src/app.ts` | change |
| `api/src/database/schema.ts`, `migrations/0005_*.sql`, `migrations/0006_*.sql` | change, add |
| `test/app-utils.ts`, `test/assistant-utils.ts`, `test/software-authenticator.ts`, `test/dev-database.setup.ts` | change (the software authenticator writes `auth_passkey` with base64 keys) |
| `site/src/components/organisms/consent-panel.core.ts` + test, `ConsentPanel.tsx` + test, `site/src/lib/queries/consent.queries.ts` | change |
| `package.json`, `VOCABULARY.md` | change |

Agent tokens (`api/src/agent/`) and notify tokens (`api/src/notify/`) are not touched.

### Slice L, last-loop-lepin (owner: `last-loop-lepin`)

| File | Action |
|---|---|
| `api/src/auth/account-handling.adapter.ts` | add (email and password with scrypt, Google, `SameSite=Lax`, `must_choose_password` field) |
| `api/src/auth/account-handling-error.core.ts` + test | add |
| `api/src/auth/auth.controller.ts` + test, `auth.middleware.ts` + test, `auth.service.ts` + test, `auth.repository.ts` + test, `auth.schema.ts` + test, `auth.core.ts` + test | change |
| `api/src/auth/password-account.controller.ts`, `password-account.service.ts` + test, `password-account.repository.ts` | change |
| `api/src/auth/google-identity.adapter.ts`, `password-hash.utils.ts` | keep |
| `api/src/auth/INVARIANTS.md` | change |
| `api/src/database/schema.ts`, `migrations/0015_*.sql`, `migrations/0016_*.sql`, `migrations/meta/*` | change, add |
| `test/fixtures.ts`, `test/dev-database.setup.ts`, `test/registration-utils.ts` | change |
| `cdk/lib/stack.ts`, `cdk/test/*` + snapshot | change |
| `VOCABULARY.md` | change |

### Order

1. Slice S rows 1 to 4 (shared modules, catalog), then a prototype check on the shared factory: build the pragma options with `basePath: '/'` and run `oauth-flow2.ts.txt` through the handler with a `resource` parameter on the token request. This settles two unknowns below before the app slices build on them.
2. Slices P, K, T, L in parallel, plus the rest of slice S (lint gate, infra, docs).
3. The main session brings the worktrees back, commits the lockfile once, runs `scripts/reports.sh`, then `/technical-validation` and `/visual-validation`.

## Tests per spec behaviour

| Behaviour | Test | Where |
|---|---|---|
| Copied argon2id password signs in | "signs in with a password hashed before the switch": insert `member_credential`, run the copy SQL, `POST /api/auth/login` | pragma `auth.controller.test.ts` |
| Copied scrypt password signs in | same shape | last-loop-lepin `password-account.service.test.ts` |
| Copied passkey signs in, counter rises | "signs in with a passkey registered before the switch" with an ES256 (77-byte COSE) and an RS256 key, built by a software authenticator | pragma, skull-king, talos controller tests |
| Copied Google subject keeps the id | insert `accounts` with `google_subject`, run the copy, sign in with a token for that `sub` | last-loop-lepin `auth.service.test.ts` |
| Copied refresh token redeems and rotates | insert `assistant_grant` with `sha256(family.secret)`, run the copy, `POST /oauth/token` | pragma and talos `oauth.controller.test.ts` |
| Copied access token answers `/mcp` | same seed, `POST /mcp` with the old access token | pragma and talos |
| Replay revokes the chain | existing replay tests | pragma, talos |
| Copy is re-runnable | run each copy migration twice, row counts unchanged | each app's `migrations.audit.test.ts` neighbour, `copy-migration.test.ts` (back-e2e) |
| Old cookie reads as signed out | send the pre-switch cookie format | each app's middleware test |
| Recovery, password change, deletion, takeover, organiser, guests, consent | the existing tests named in the table above, rewired to Better Auth sessions | per app |
| Error codes keep messages | one test per mapped code in each `account-handling-error.core.test.ts` | per app |
| Shared units at 100% | `account-handling.core`, `oauth-path-alias.utils`, `token-hash.utils`, `login-identifier.utils`, `account-handling-error.utils`, `copied-credential.utils` | `packages/shared` |
| Lint corpus | one case per corpus file, asserting which of the two checkers flags it (table under *Pre-flight gates*) | `scripts/gates/migration-sql-dsql-compat.gate.test.ts`, `scripts/check-migration-sql-dsql-lint.test.ts` |

## Risk register

- **DSQL caps a transaction at 3,000 modified rows** (AWS quota page, read by the last-loop-lepin agent 2026-12-19). Each copy statement is one transaction. last-loop-lepin got accounts on 2026-12-15 (PR #493) and production holds 24 runners, 0 shotgun requests and 0 waivers (measured 2026-12-19 with `scripts/db-read.sh`); skull-king has 0 accounts linked to a player and pragma 5 members (measured). No copy approaches the cap (inferred), so no statement is split. Detection: the migration fails and stops the deploy before the Lambda switches.


| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| Copied passkeys fail to decode because Postgres wraps base64 | high | `replace(encode(...), E'\n', '')` in every passkey copy | back-e2e with a 77-byte and an RS256 key; `account.sign_in_failed=passkey` with `account.credential_copied=true` in the wide events after merge |
| A copied passkey fails for another reason (RP ID, origin, credential id encoding) | high | RP ID and origin read from the same variables; credential id copied as is, both sides base64url | same back-e2e; failure field above, compared with the week before |
| Counter regression refused by SimpleWebAuthn | medium | counter copied as stored; old code may still raise the old counter after the copy, which only makes the copied value lower, which verification accepts | `AUTHENTICATION_FAILED` with `credential_copied=true` |
| Old code keeps writing old tables after the copy (rotated refresh token, new password, new passkey), because the API Lambda and the migration resource have no ordering in CloudFormation (`lambda-api.ts:143-147` passes the schema name as plain strings) | medium | API handler gains a dependency on the schema custom resource, so new code starts after its migration; the window left is the old code serving between copy and switch. No token bridge (the operator rejected temporary bridges at the switch). A connector caught in it reconnects once. | `invalid_grant` reported to error tracking with `oauth.client`; sign-in failures with `credential_copied=true` |
| That dependency changes the synthesized template of every full-stack app, so the merge redeploys borsouvertures and banana-rush too | low | stated in the PR's before-merge block | `scripts/pr/deploy-fanout.ts` output in the PR |
| OCC conflict on `auth_signing_secret` at first claim or on `auth_passkey.counter` when two sign-ins race | low | claim retried with `retryingConflictAborts`; counter conflict surfaces as one refused sign-in, retried by the member | conflict codes `OC000`, `OC001`, `40001` in the wide events |
| Copy statement exceeds DSQL's per-transaction row cap | medium for last-loop-lepin, low elsewhere | cap looked up before the last-loop-lepin copy; split by `id` ranges if the account count could exceed it | migration failure stops the deploy; runner names the failed statement (`failed-statement.utils.ts`) |
| `ON CONFLICT` targets an async unique index still building | high | every unique the copy relies on is an inline constraint in `CREATE TABLE`; the copy uses bare `ON CONFLICT DO NOTHING` | first preview deploy of pragma; local back-e2e cannot see it (Postgres builds synchronously) |
| `encode`, `translate` or `replace` unsupported on DSQL | medium | functions are standard Postgres; DSQL plans a statement before reading rows, so a refusal shows even on a preview with no passkey rows | first preview deploy of pragma and skull-king |
| Preview clones `auth_session` or `auth_oauth_*` from prod after the merge | high | clone lists above; `listUndecidedCredentialTables` refuses a missing decision | `cdk/test/stack.test.ts` assertions; synth fails on an undecided table |
| `basePath: '/'` breaks Better Auth's router | medium | order step 1 runs the OAuth flow through the handler with that base path | prototype run output before the app slices start |
| `resource` on a token request answers `invalid_target` for copied grants | high | copied refresh tokens carry `resources: ["<issuer>/mcp"]`, and a resource row exists per stage | order step 1; back-e2e refresh with `resource` |
| New grants get no refresh token, because Better Auth issues one only with `offline_access` (`authorize-J-KKLn2h.mjs:2135`) and pragma's clients ask `scope=pragma` | high | alias appends `offline_access` to authorize and register scopes; copied clients hold both scopes | back-e2e "a new consent issues a refresh token" |
| Consent after the login-page redirect does not issue a code | medium | `loginPage` and `consentPage` are the same site page; the page posts the signed query to `oauth2Consent` | back-e2e "consents from a signed-out start" |
| A refresh token rotated before the switch is replayed after it: only the current hash is copied, so the replay is an unknown token and revokes nothing | low | none possible; the old hashes were never stored | listed in the hand-off report as a spec edge that no longer holds for pre-switch tokens |
| pragma usernames with `-` refused by the username plugin's default validator | high | `isValidUsername` from pragma's `usernameSchema` | back-e2e with a dashed username |
| last-loop-lepin holds a Google and a password account on one email, or two emails differing by case, which one unique `auth_user.email` cannot hold | medium | Google rows copied first; the later conflicting row is skipped, which applies the takeover rule at the switch (open question) | count of `accounts` rows with no `auth_user`, run by the operator's Borso Admin session (the reader refuses both tables) |
| Better Auth's `origin` check refuses a server-side `auth.api` call that carries the browser's headers | medium | `trustedOrigins` lists each site origin | every back-e2e sign-in sends an `Origin` header |
| `infra/cdk` coverage gate at 100% | medium | each changed function gets its test in the same slice | `pnpm --filter @borso/infra test` coverage report |
| Shared module admitted with one importer | low | each module lists its importers above; `registration-context.adapter.ts` and `oauth-*` have two | `scripts/quality/check-shared-package-admission.ts` in pre-commit |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`. Better Auth's `APIError` is read through `readAccountHandlingErrorCode`, a zod parse, never cast.
- [ ] No `any`. The factory is generic over the plugin tuple, so `auth.api.signInUsername` stays typed per app.
- [ ] No abbreviations or one-letter locals outside trivial loop indices.
- [ ] Magic numbers and strings extracted to named constants (lifetimes come from each app's existing constants; `TALOS_OWNER_USER_ID`, `COPIED_ID_PREFIX`).
- [ ] No prose comments. `borso/no-comments` refuses every comment a machine does not read, so the why goes in a name or the commit message.
- [ ] Function names describe the result, not the mechanism.
- [ ] Conventional-commit scopes `shared`, `pragma`, `skull-king`, `talos`, `last-loop-lepin`, `infra`, `ci`, `docs`, `deps`.
- [ ] Every pure helper this feature introduces lives in `<name>.utils.ts` or `<name>.core.ts` with a sibling test covered at 100%.
- [ ] Every new file in `apps/` and `packages/` carries `// @FollowsBlueprint <id>`: `adapter-external-service` for the instances, `repository-owned-transaction` for account writes, `repository-conditional-claim` for the secret claim, `core-lookup-table` for the error maps, `middleware-session-gate` for the gates, `utils-pure-module` for the utils.
- [ ] No Drizzle `sql` tag outside a repository or a migration (`borso/no-raw-sql-outside-migrations`).
- [ ] No `useEffect` in the two consent changes.
- [ ] A `refactor:` commit that replaces the cookie modules names what they had that the new one drops: a session readable with no database read (pragma, skull-king).

## Pre-flight gates

Run, in order, before push:

1. `pnpm --filter @borso/shared test` and `pnpm --filter @borso/shared test:mutation`.
2. `pnpm --filter @borso-app/pragma build`, same for `skull-king`, `talos`, `last-loop-lepin`.
3. `pnpm --filter @borso-app/pragma test:e2e`, same for the three others.
4. `pnpm --filter @borso/infra test`, and each app's `cdk/test` synth suite.
5. `pnpm exec tsx scripts/check-migration-sql-dsql-lint.ts` and `scripts/gates/migration-sql-dsql-compat.gate.ts` with no arguments, over every migration.
6. `pnpm exec vitest run scripts/gates/migration-sql-dsql-compat.gate.test.ts scripts/check-migration-sql-dsql-lint.test.ts`.
7. `grep -L "ON CONFLICT DO NOTHING" apps/*/api/src/database/migrations/00{06,09,16,38}_copy_*.sql` prints nothing.
8. `/visual-validation docs/features/meta/shared-account-handling/spec/spec.md`, signing in on each app's dev server with the seeded member.
9. `/technical-validation docs/features/meta/shared-account-handling/spec/spec.md`.

Run once while planning (gates 5 and 6 on stubs, since the code does not exist yet):

- `dsql-lint 0.2.22` and the current local checker over the 18 corpus files and 6 extra forms. Flagged by `dsql-lint`: `02-fk` (`foreign_key_not_valid`), `05-using` (`index_using`), `08-add-col-notnull` and `09-add-col-default` (`add_column_constraint`), `11-sync-index` (`index_async`), `13-serial` (`serial_type`), `14-trigger` (`unsupported_create_trigger`), `18-temp` (`temp_table`), `alter-column-type`, `add-unique`, `text-array` (`array_type`), `set-not-null`. Missed by `dsql-lint` and caught by the local checker: `01-jsonb`, `add-jsonb`, `10-drop-not-null`, `12-drop-column`, `16-set-default`, `drop-default`. Missed by both: `03-inline-fk`, `04-multi-ddl`, `06-partial`, `07-advisory`. The trimmed checker adds `06-partial`, `03-inline-fk` and `04-multi-ddl` (two DDL statements inside one breakpoint chunk: the runner splits only on `--> statement-breakpoint`, so such a chunk reaches DSQL as one transaction and fails, and a hand-written `--custom` migration is where it would appear). `07-advisory` has never appeared in a migration and stays unchecked.
- A stub `0037_copy_accounts_into_auth_tables.sql` (the `auth_user` and `auth_passkey` statements above) through both: `dsql-lint` clean, local checker exit 0.
- The prototype schema `oauth-migration.sql` through `dsql-lint`: `index_async` 19, `index_using` 19, nothing else.
- `base64.decode` of a wrapped string: throws `Invalid Base64 character`. Postgres 16 `encode(77 bytes, 'base64')`: newline at position 77; stripped length 104.

## Open questions / unknowns

- **Product call, last-loop-lepin, one email held by two accounts.** Example: Anna signed up with `anna@x.fr` and a password, and someone also holds a Google account on `anna@x.fr`. Better Auth allows one account per email. Options: (a) at the switch, the Google account keeps the email and the password account stops signing in with its password, which is what the next Google sign-in does today; (b) keep both until that next Google sign-in, which needs a second email column and a custom lookup in the shared code. Recommendation: (a), because it ends in the same state the rule already produces and adds no code. How many accounts this touches is unknown (the reader cannot count `accounts`).
- **Unknown, settled by order step 1:** whether Better Auth's router serves `basePath: '/'`, and whether a refresh with `resource` succeeds on a copied grant.
- **Unknown, settled by the first preview deploy:** whether DSQL accepts inline `UNIQUE` in `CREATE TABLE` for the new tables and the `encode`, `replace` and `translate` functions in the copy. pragma and skull-king have previews; talos and last-loop-lepin are first checked in production (`docs/knowledge/talos-checks-only-production-can-run.md`).
- **Unknown:** DSQL's per-transaction row cap and last-loop-lepin's account count.
- **Unknown, read at implementation:** how `@better-auth/oauth-provider` stores a pending authorization code in `auth_verification`, which pragma's member deletion needs to delete "unused codes". The held-by test names the outcome; the implementer reads `authorize-J-KKLn2h.mjs` for the identifier shape.
- **Unknown:** whether Better Auth runs global `after` hooks when an endpoint throws `APIError`. skull-king's compensation does not rely on it (the controller deletes on throw), so this stays informational.

## Missing technical skills

- A `better-auth` skill: plugin builders, `auth.api` with `returnHeaders`, what DSQL needs (no foreign keys, `jsonText`, inline uniques), and the `basePath`/issuer coupling.
- A `dsql-migration` skill that turns the compat-gaps page into a checklist for a data-copy migration: deterministic ids, bare `ON CONFLICT DO NOTHING`, inline uniques, base64 wrapping.
