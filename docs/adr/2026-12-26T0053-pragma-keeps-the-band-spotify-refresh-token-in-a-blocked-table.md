# ADR-2026-12-26T0053: pragma keeps the band's Spotify refresh token in a table no preview and no reader can read

- **Status:** accepted
- **Date:** 2026-12-26
- **Deciders:** Hugo
- **Tags:** setlist-spotify-playlist, pragma, data, secrets

## Context

A member exports a setlist as a playlist in the band's one Spotify account
([spec](../features/pragma/setlist-spotify-playlist/spec/spec.md)). Spotify
lets pragma write there only with a token a person approved. That token is a
refresh token. It lasts 180 days from the approval, and a refresh sometimes
returns a new one that replaces it (Spotify's page on refreshing tokens, read
2026-12-26). So pragma itself receives the token at connection, and pragma
itself rewrites it now and then. Nobody types it.

Before this decision pragma's only Spotify secret was the client id and secret, which the
operator writes once in an SSM parameter and the API only reads
(ADR-2026-09-15T2023). That record rejected the database for that secret. The
question here is where a secret the application writes should live.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A member should connect the account once and export for 180 days | Whether an export needs a new approval at Spotify |
| No added AWS cost | operator | medium | The operator asked for no new line on the bill, even of cents (his answer, 2026-12-26) | The vendor's price for the store |
| Like the rest of pragma | operator | medium | The operator asked for what pragma already does for its other secrets, with no new service or mechanism (his answer, 2026-12-26) | Whether the store and the API's rights on it already exist in `apps/pragma/cdk/lib/stack.ts` |
| What a leaked database yields | author | medium | The token acts on a person's Spotify account | What a full read of the application database hands over |

## Decision

**A one-row table, `spotify_connection`, listed in
`SECRET_TABLES_BLOCKED_ON_PREVIEW`.** The token sits beside the other secrets
the application writes for itself, costs nothing, and needs no new right for
the API. It loses on what a leaked database yields, and the scope asked of
Spotify bounds that loss.

## Consequences

- `+` No new AWS resource and no new right. The API already reads and writes
  its own tables.
- `+` No preview and no reader role sees the token. The blocked list keeps the
  table out of preview copies and out of the SELECT-only role
  (`SECRET_TABLES_BLOCKED_ON_PREVIEW` in `apps/pragma/cdk/lib/stack.ts`).
- `-` The token is stored plain. Whoever reads the whole database can add or
  change public playlists on the connected account until the 180 days end or
  the operator removes pragma's access in his Spotify account. The scope
  `playlist-modify-public` gives nothing else (Spotify's scopes page, read
  2026-12-26).
- `-` A database restore brings back an old token. If Spotify rotated it since,
  the restored one is refused and a member reconnects.
- `~` The wide event of a connection or an export never carries the token, the
  authorization code or the account name.

## Alternatives considered

### Option A — a blocked table in the application database (chosen)

- **Raised by:** author
- **Summary:** `spotify_connection` holds one row: the Spotify account, the
  refresh token, the date of the approval and the date Spotify refused it. A
  rotated token is written `WHERE refresh_token = <the one used>`.
- **Strengths:**
  - Members connect once (criterion 1).
  - No new resource (criterion 2).
  - `vapid_key_pair` holds a private key the same way, written by the
    application (`api/src/notifications/notifications.schema.ts`), and the
    `auth_*` tables hold refresh tokens pragma issues (criterion 3).
- **Costs:**
  - A plain third-party token in the database (criterion 4).
- **Rationale:** It wins the three criteria the operator raised. The one it
  loses is bounded by the scope and by the 180 days.

### Option B — an SSM parameter the API rewrites (rejected)

- **Raised by:** author
- **Summary:** The token lives in a `SecureString` parameter next to the client
  credentials, and the API overwrites it at each rotation.
- **Strengths:** Encrypted by KMS and outside the database (criterion 4). A
  standard parameter costs nothing to store, according to an AWS Builder Center
  article read 2026-12-26, not AWS's own pricing page (criterion 2).
- **Costs:** The API holds `ssm:GetParameter` on one parameter today
  (`stack.ts`). It would gain `ssm:PutParameter`, the first write right a
  pragma Lambda has outside its database and bucket. Two concurrent rotations
  have no conditional write to settle them.
- **Rejection rationale:** It loses on "like the rest of pragma". It would win
  if what a leaked database yields were weighted high.

### Option C — AWS Secrets Manager (rejected)

- **Raised by:** author
- **Summary:** One secret, rotated by the API through the Secrets Manager API.
- **Strengths:** Encrypted and outside the database (criterion 4).
- **Costs:** $0.40 per secret per month and $0.05 per 10,000 calls (AWS pricing
  page, read 2026-12-26). A service pragma does not use.
- **Rejection rationale:** It loses on cost and on "like the rest of pragma",
  two of the operator's criteria.

### Option D — do nothing, keep no token (rejected)

- **Raised by:** author
- **Summary:** pragma stores nothing. Each export sends the member to Spotify
  to approve, and uses the token once.
- **Strengths:** Nothing to leak, nothing to pay.
- **Costs:** Every export is a trip to Spotify, and only the account's owner
  can approve, so the other members cannot export at all.
- **Rejection rationale:** It loses on the first criterion.

## Scores

|             | A — blocked table | B — SSM rewritten | C — Secrets Manager | D — no token |
|---|---|---|---|---|
| Does it change the app for its users | ✓ one approval per 180 days | ✓ same | ✓ same | ✗ an approval at every export, by the owner only |
| No added AWS cost | ✓ no new resource | ✓ standard parameter, free per a secondary source | ✗ $0.40 per month | ✓ nothing stored |
| Like the rest of pragma | ✓ as `vapid_key_pair` and the `auth_*` tables | ✗ a first parameter write right | ✗ a new service | ✓ no mechanism |
| What a leaked database yields | ✗ a token for public playlists, 180 days at most | ✓ nothing | ✓ nothing | ✓ nothing |

## Implementation pointers

- Spec: `docs/features/pragma/setlist-spotify-playlist/spec/spec.md`, *Database changes*
- Plan: `docs/features/pragma/setlist-spotify-playlist/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/pragma/cdk/lib/stack.ts` (the blocked list)
- Related ADRs: ADR-2026-09-15T2023 keeps the client credentials in SSM and
  rejected the database for them. It does not transfer, because the operator
  writes that secret once and the application writes this one.
  ADR-2026-12-26T0054 is the flow that obtains the token.
