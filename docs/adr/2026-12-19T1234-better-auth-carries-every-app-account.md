# ADR-2026-12-19T1234: Better Auth carries the accounts of every app, on DSQL without foreign keys

- **Status:** accepted
- **Date:** 2026-12-19
- **Deciders:** hugoleborso
- **Tags:** shared-account-handling, auth, data

## Context

Four apps hold accounts, each with its own hand-written code (read this session, see the spec's *Gemba*).
- pragma, skull-king and talos each carry a passkey stack on `@simplewebauthn/server`, of about 130 lines each.
- Four signed-cookie modules exist: pragma, skull-king, talos and borsouvertures.
- pragma and talos each run an OAuth server of about 1,000 lines, and talos's is a hand port of pragma's.
- Two password hash formats exist: argon2id (pragma) and scrypt (last-loop-lepin).

A fix lands four times or drifts. The operator chose Better Auth on 2026-12-19 and asked that every app with accounts use it, archipel included. Production accounts exist, so no member may re-enrol and no assistant connector may need reconnecting. The database is Aurora DSQL, which rejects foreign keys, `jsonb` and array columns (`docs/knowledge/dsql-postgres-compat-gaps.md`).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | Members keep their passkey, Google account or password | Prototype sign-in with a copied legacy credential |
| Assistant connectors keep working | operator | high | claude.ai and Le Chat connectors on pragma and talos | A refresh token issued by our server redeems on the new one |
| One place for a fix | operator | high | The reason for the move | Auth code left in each app's own folder |
| Runs on DSQL | author | high | Every app's database | Both DSQL linters and a local run of every flow |

## Decision

**Better Auth 1.7, with its Drizzle adapter, on foreign-key-free tables.** Each app builds its instance from one factory in `packages/shared/`. Every Better Auth table carries the `auth_` prefix. Foreign keys are removed, and `jsonb` and array fields use a `jsonText` Drizzle column that stores JSON as text. Passwords verify against the stored argon2id and scrypt hashes through `password.verify`. The OAuth provider hashes tokens as sha256 hex, the way our servers do, so copied grants keep redeeming. Better Auth requires a unique `email`; apps without one map it to a `login` or `username` column. This option alone meets every criterion without a member re-enrolling, measured in the spec's prototype.

## Consequences

- `+` A sign-in fix, a new method or a security patch lands once, in `packages/shared/`, then in each app by a version bump.
- `+` The two OAuth servers of about 1,000 lines each, and the three passkey stacks, leave the repository.
- `+` archipel and every later app start from the same factory.
- `-` Better Auth's schema assumes foreign keys, `jsonb` and arrays. Each Better Auth upgrade must regenerate the schema and pass both DSQL linters, because a new field may bring one of those back.
- `-` Account deletion no longer cascades in the database. A hook deletes passkeys, and every new plugin table needs the same check (measured in the prototype: passkeys stayed behind without it).
- `-` Members sign in once more at the switch, because no old cookie carries over (operator, 2026-12-19).
- `~` Better Auth's `email` field holds a login identifier in pragma and skull-king. A reader of those tables must not take it for a mailbox.

## Alternatives considered

### Option A — Better Auth with the Drizzle adapter (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*.
- **Strengths:**
  - Copies every credential, measured in the prototype (`docs/features/meta/shared-account-handling/spec/prototype/`).
  - Covers passkey, Google, username, email and password, anonymous and OAuth server with maintained plugins.
- **Costs:**
  - A schema adaptation layer for DSQL, kept in `packages/shared/`.
  - One dependency family (`better-auth`, `@better-auth/passkey`, `@better-auth/oauth-provider`).
- **Rationale:** the operator's choice, and the prototype shows it meets the criteria.

### Option B — Keep the hand-written code and extract it into packages/shared (rejected)

- **Raised by:** author
- **Summary:** move the existing passkey, cookie and OAuth code into `packages/shared/` without a library.
- **Strengths:** no data migration and no sign-out.
- **Costs:** the repository keeps maintaining WebAuthn, session and OAuth security code alone.
- **Rejection rationale:** loses on one place for a fix only partly; the operator chose a maintained library.

### Option C — Better Auth with the Kysely adapter (rejected)

- **Raised by:** author
- **Summary:** same library, through Kysely instead of Drizzle.
- **Strengths:** Kysely's dialect handling might avoid some type mapping.
- **Costs:** a second query builder beside Drizzle in every app.
- **Rejection rationale:** every app already uses Drizzle, and the Drizzle adapter passes every flow.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Does it change the app for its users | ✓ one sign-in again, no re-enrolment | ✓ nothing changes | ✓ same as A |
| Assistant connectors keep working | ✓ measured | ✓ unchanged | ✓ same plugin |
| One place for a fix | ✓ library plus one factory | ✗ we still own the security code | ✓ |
| Runs on DSQL | ✓ with `jsonText` and no foreign keys | ✓ already | ✓ untested |

## Implementation pointers

- Spec: `docs/features/meta/shared-account-handling/spec/spec.md`
- Plan: `docs/features/meta/shared-account-handling/plan/plan.md`
- Commit: stamped by /after-task-kaizen on merge
- Files: `packages/shared/` account factory, each app's `api/src/auth`
- Related ADRs: supersedes ADR-2026-09-14T1904, ADR-2026-10-23T0228 and ADR-2026-11-29T1244; builds on ADR-2026-12-11T1737 (the Google button stays, Better Auth checks its token).

## Revision 2026-12-19

- **Grant:** the `auth_*` tables may declare an inline `UNIQUE` constraint inside their `CREATE TABLE`, which `docs/standards/11-database.md` otherwise allows only with an ADR. This covers `auth_user.email`, `auth_user.username`, `auth_passkey.credential_id`, `auth_oauth_resource.identifier` and the OAuth token columns Better Auth looks rows up by.
- **Why:** Better Auth finds a row by each of these values, so each value must name one row.
- **Unverified:** that Aurora DSQL enforces an inline `UNIQUE` from the first row, rather than building its index asynchronously as it does for `CREATE INDEX ASYNC`. The local Postgres suites enforce it, and they cannot answer this for DSQL.
- **The check:** the first pragma or skull-king preview deploy that applies the migration.

