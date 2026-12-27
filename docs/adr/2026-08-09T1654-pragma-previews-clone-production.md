# ADR-2026-08-09T1654: pragma previews clone production, credentials included

- **Status:** accepted
- **Date:** 2026-08-09
- **Supersedes / relates to:** [ADR-2026-05-19T1955](./2026-05-19T1955-pragma-shared-password-auth.md) (shared-password auth), and the opposite call made for `last-loop-lepin` in `apps/last-loop-lepin/cdk/lib/stack.ts`

## Context

A pragma preview used to start from an empty schema and be filled by
`POST /api/__test/seed`, which writes a fixture: five instruments, four
invented members, a handful of songs. That is enough to prove the app renders
and nothing else. Reviewing a change against a catalogue of two hundred real
songs, real setlists and real mastery history is a different activity from
reviewing it against a fixture, and it is the activity the operator actually
wants a preview for.

`last-loop-lepin` already clones production into every preview for exactly this
reason. pragma did not, and the asymmetry was accidental rather than decided.

Two facts make the decision non-obvious:

1. **The repository is public.** Anyone can read `apps/` and the workflows.
2. **pragma holds personal data** — the band's members, their instruments,
   their rehearsal history. `last-loop-lepin`'s cloned data is race results
   that the production site publishes to spectators anyway; pragma's is not
   published anywhere.

So for pragma the *data* is the secret, and whatever protects the preview has
to be a real credential rather than a formality.

## Decision

Preview and integ schemas clone `prod`, with:

| | |
|---|---|
| `tableBlocklist` | `auth_attempt` — rate-limit counters, meaningless across schemas; `member_passkey` and `webauthn_challenge` — a passkey is bound to production's relying-party id, so it cannot sign into a preview host; `calendar_feed` and `member_calendar_feed` — secret addresses that read a member's whole calendars, so a preview starts with no feeds; the feeds moved to `calendar_feed` on 2026-10-29 when a member could connect several, and `member_calendar_feed` is left empty and still blocked ([ADR-2026-10-02T1352](./2026-10-02T1352-calendar-feed-address-in-its-own-table.md)); `push_subscription` — a band member's real phone, so a preview never pushes to it ([ADR-2026-10-23T0932](./2026-10-23T0932-pragma-sends-web-push-like-talos.md)); `vapid_key_pair` — production's push signing key, so a preview generates a pair of its own instead of signing as production; the take and take_comment tables were here until 2026-10-29, because a take's object key points at production's uploads bucket, which a preview could not read; superseded for those two tables by [ADR-2026-10-29T1115](./2026-10-29T1115-pragma-previews-clone-takes-and-read-their-audio-from-production.md), which clones them and grants the preview read-only access to the takes in that bucket; `assistant_client`, `assistant_authorization_code` and `assistant_grant` — what pragma's authorization server issued to assistants, so a production token never works on a preview ([ADR-2026-10-23T0228](./2026-10-23T0228-pragma-is-its-own-oauth-authorization-server.md)); `realtime_connection` — the open WebSocket connections of production's tabs, so a preview never posts to them ([ADR-2026-11-04T0227](./2026-11-04T0227-pragma-pushes-stale-scopes-over-the-websocket-channel.md)); `concert_registration` — the first names and emails fans gave for a concert, personal data a preview has no reason to hold (added 2026-11-26 with the public concert sign-up page); `assistant_grant_use`, `auth_oauth_access_token`, `auth_oauth_client`, `auth_oauth_client_assertion`, `auth_oauth_client_resource`, `auth_oauth_consent`, `auth_oauth_refresh_token` and `auth_oauth_resource` — the same assistant grants and clients once Better Auth holds them, and the issuer-bound resource each stage writes for itself; `auth_passkey` — a passkey once Better Auth holds it, bound to production's relying-party id like `member_passkey`; `auth_session`, `auth_verification` and `auth_signing_secret` — production's live sessions, pending challenges and the key that signs its cookies, so a preview signs its own (added 2026-12-19 with [ADR-2026-12-19T1234](./2026-12-19T1234-better-auth-carries-every-app-account.md)); `idempotent_write` — the answers production gave to its members' writes, which no tab of a preview will ever ask for again (added 2026-12-23 with [ADR-2026-12-23T0102](./2026-12-23T0102-pragma-writes-leave-through-a-durable-outbox.md)); `spotify_connection`, the token that writes playlists in the band's Spotify account, so a preview never acts there (added 2026-12-26 with [ADR-2026-12-26T0053](./2026-12-26T0053-pragma-keeps-the-band-spotify-refresh-token-in-a-blocked-table.md)) |
| `columnsToNullify` | `member.avatar_s3_key` and `session.poster_s3_key` — prod's key in the preview's bucket is a 404 |
| **cloned deliberately** | `app_config` — the shared password hash *and* the HMAC key; `member_credential` — each member's own username and password hash; `auth_user` and `auth_account` — the same member sign-in and password hash once Better Auth holds them (2026-12-19) |
| `tablesToReplace` | `app_config`, `member_credential`, `auth_account` — emptied in the target immediately before the copy |
| **left alone deliberately** | `song.chart` — most charts are inline ChordPro text, which is the useful part; a PDF chart merely 404s |

`app_config` appears twice on purpose. It is a singleton keyed on `id=1`, and the
clone INSERT is `ON CONFLICT DO NOTHING`, so cloning alone is not enough: a schema
bootstrapped before cloning existed keeps its old row, which leaves the preview on
the fixture's published password while it now holds real production data. Naming it
in `tablesToReplace` empties the row first, so production's credential is
authoritative on every deploy.

Cloning `app_config` is the load-bearing part. It means **a preview's password
is production's password**.

The alternative was to blocklist it, as `last-loop-lepin` does with
`admin_credentials`, and give previews their own password. Every way of doing
that is worse here:

- **Hard-code one** (`pragma-preview`, as the fixture did) — the repository is
  public, so this is equivalent to publishing the band's data.
- **Put one in a GitHub secret** — a second credential to create, rotate and
  remember, protecting a copy of data the first credential already protects.
  More moving parts for no more security.
- **Generate one per preview** — it has to be delivered somewhere, and Actions
  logs on a public repository are public.

Production's own password is the only credential that is neither published nor
in need of distribution, and the people who may see preview data are exactly
the people who already know it.

The auto-seed is skipped for pragma, because `deleteAllDomainRows()` would
throw the clone away on every deploy. The workflow decides this by reading the
code — an app is skipped when its stack passes `cloneFromSchema` **and** its
seed calls `deleteAllDomainRows` — so `last-loop-lepin`, which clones but
upserts, keeps being seeded.

## Consequences

**Negative, and accepted.**

1. **Every preview database holds `hmac_key`, the symmetric key that signs
   session cookies.** A leaked preview database yields key material that would
   validate against production. This is the real cost of the decision. It is
   accepted because the alternative — a second shared credential, published or
   distributed — has a wider blast radius, and because `rotatePassword()`
   rerolls both the hash and the key if a preview is ever suspected.
2. **Personal data now sits in N preview databases** rather than one production
   database, and each is torn down on PR close rather than managed. The
   operator owns the data and has accepted this explicitly; it would not be an
   acceptable default for data belonging to someone else.

**Positive.**

3. Previews are useful for review, which is the entire point of having them.
4. No credential is hard-coded anywhere; deleting `SEED_ADMIN_PASSWORD`'s role
   in previews removes a published password that previously guarded fixture
   data and would have guarded real data the moment cloning was switched on.

**Guard rails.** `apps/pragma/cdk/test/stack.test.ts` pins both halves: prod
never clones (a self-clone is destructive), and the exclusion list cannot
shrink without failing a test.

## Amendment, 2026-10-05: member credentials follow the same rule

When pragma moved from one shared password to member accounts, commit
`03bd354` blocklisted `app_config` and `member_credential` along with the
passkeys, which contradicted this decision without amending it. Previews then
started with no credential at all and could not be signed into except by
calling `set-password` first. Both tables are cloned again, and replaced on
every deploy, so a member signs into a preview with the name and password
they use in production. Passkeys stay excluded because they cannot work on
another host anyway.

## What would change this decision

If pragma ever holds data belonging to someone who has not agreed to it being
copied into previews — another band, a paying customer — the trade collapses
and previews should go back to a fixture, or to a pseudonymising
`columnsToNullify` on `member.first_name`.

## Amendment, 2026-12-09: posters are cloned

`session.poster_s3_key` is no longer nulled. A preview reads the poster from
production's uploads bucket when its own bucket lacks the key, as it does for
takes. See [ADR-2026-12-09T1308](./2026-12-09T1308-pragma-previews-clone-posters-and-read-them-from-production.md).
`member.avatar_s3_key` is still nulled.

## Amendment, 2026-12-19: Better Auth tables

pragma's accounts moved onto Better Auth ([ADR-2026-12-19T1234](./2026-12-19T1234-better-auth-carries-every-app-account.md)).
The rule is unchanged: a preview shares production's passwords and nothing
else that signs a member in. `auth_account`, which holds the password hash,
joins `tablesToReplace`; `auth_user` is cloned like `member`. Every other
`auth_*` table and `assistant_grant_use` is blocked. The old tables keep their
rows until a later pull request drops them.

## Amendment, 2026-12-27: no cloned preview is seeded by a deploy

`preview.yml` now skips the seed for every app whose stack passes
`cloneFromSchema`, whatever its seed does. The rule above also read the seed for
`deleteAllDomainRows`, and kept seeding `last-loop-lepin` because its seed only
added rows. Since PR #617 that seed removes every edition first, so each push
wiped the clone, and what a validator had written in it. A validator that needs
a fixture there calls `POST /api/__test/seed?fixture=<name>`.
