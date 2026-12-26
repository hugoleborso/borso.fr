---
summary: 'A pragma preview clones production''s credentials; an agent signs in only after seeding that preview, which wipes its clone, so offer the seed as an option and ask before running it.'
triggers:
  commands:
    - 'pragma-pr-\d+(-api)?\.preview\.borso\.fr'
    - 'scripts/iphone\.sh'
---

# A pragma preview cannot be signed into

_Last verified: 2026-10-05 — by reading `apps/pragma/cdk/lib/stack.ts` and
`auth/credentials.service.ts`._

A pragma preview is signed into with production's credentials, which an agent
does not hold. This is deliberate ([ADR-2026-08-09T1654](../adr/2026-08-09T1654-pragma-previews-clone-production.md)).

1. **The preview clones production.** `preview.yml` skips the seed for pragma,
   because the fixture seed wipes before it writes and would throw the clone
   away. See [`dsql-clone-from-prod.md`](./dsql-clone-from-prod.md).
2. **`app_config` and `member_credential` are cloned and replaced each time
   the schema custom resource runs**, so the group password and each member's
   own password are production's. That resource runs on the preview's first
   deploy and when a migration file changes, not on every deploy: its payload
   carries a digest of the migrations (`infra/cdk/src/constructs/dsql-schema.ts`).
   A seed therefore stays until the next migration change. After a seed,
   production's passwords no longer sign in on that preview, only the fixture's
   (measured on PR #261, 2026-11-04).
3. **Passkeys are not cloned.** A passkey is bound to production's
   relying-party id and cannot sign into a preview host.

Between 2026-09-14 (commit `03bd354`) and 2026-10-05 both credential tables
were blocklisted instead, so a preview had no credential at all and answered
every login and recovery with `503 auth-not-bootstrapped`, shown as
*L'application n'est pas encore initialisée*.

## What can still be tested on a pragma preview

More than it looks like, because the public surface is the part that a
dependency bump is most likely to break:

- `GET /api/health`.
- `POST /api/auth/login` with a malformed body — the `zValidator` 400 path,
  which returns the `SafeParseError` shape the front end's response types now
  carry.
- `POST /api/auth/login` with a wrong password — 401, and it proves the
  credential read against DSQL works.
- Any gated route uncookied — `401 session-required`, which proves the
  middleware is mounted.
- The login screen itself, end to end: a wrong password exercises the mutation,
  the `isResponseSuccessful` narrowing, `ApiError`, and the error UI.

That was enough to validate the hono, zod-validator and drizzle upgrades in
PR #95 on the preview. The authenticated **screens** were not covered there,
and were driven locally instead.

A steps file for `scripts/iphone.sh` hits the same wall. On PR #595 two runs
typed the fixture password into the preview, and every signed-in step failed.
In Safari, a Pragma preview shows its public pages only.

## If you need the authenticated screens

Three options, in order of preference:

- **Locally.** `scripts/local-postgres.sh`, then seed and write your own
  credential row. This is what PR #95 did for last-loop-lepin's admin forms.
- **On the preview, signed in by the operator.** They use their production
  account.
- **On the preview, after a seed, with the operator's go for that preview.**
  A preview mounts `POST /api/__test/seed`, which deletes the cloned domain
  rows of that preview's schema and writes the fixture, so `hugo`, `lea`,
  `marc` and `sarah` sign in with `pragma-preview`. It touches nothing outside
  that schema. Offer it as an option with that cost before saying the preview
  is out of reach, and run it as a call of its own.

`last-loop-lepin` is not in the same position: its seed only upserts, so its
preview is seeded with a fixture — but the seed does **not** write an
`admin_credentials` row either, so its admin screens have the same gap for the
same practical reason.

## See also

- [`dsql-clone-from-prod.md`](./dsql-clone-from-prod.md) — why the preview
  carries production rows in the first place.
- [`a-preview-host-answers-after-its-stack-is-gone.md`](./a-preview-host-answers-after-its-stack-is-gone.md)
  — the other reason a preview can look alive and not be testable.
- [`fresh-prod-bootstrap-503.md`](./fresh-prod-bootstrap-503.md) — the opposite
  end of the same state machine, when there is no config row at all.
