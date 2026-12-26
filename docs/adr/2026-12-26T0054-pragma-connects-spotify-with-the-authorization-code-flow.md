# ADR-2026-12-26T0054: pragma connects the band's Spotify account with the authorization-code flow and an API callback

- **Status:** accepted
- **Date:** 2026-12-26
- **Deciders:** Hugo
- **Tags:** setlist-spotify-playlist, pragma, auth, spotify

## Context

pragma talks to Spotify with the client-credentials flow, which reaches the
search endpoint and nothing that belongs to a person (ADR-2026-09-15T2023).
Creating a playlist in the band's account needs a person's approval
([spec](../features/pragma/setlist-spotify-playlist/spec/spec.md)). The
operator chose one account for the whole band, connected from the Band tab by
any member (his answers, 2026-12-26).

Two constraints close doors. Spotify sends the browser back to one registered
address that must match exactly (Spotify's redirect URI page, read
2026-12-26). And pragma's session cookie is `SameSite=Strict`
(`apps/pragma/api/src/auth/account-handling.adapter.ts`), so the request that
arrives from Spotify carries no session.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | One member connects once, and every member then exports to the same account | Who must approve at Spotify, and how often |
| Nothing for the operator to do | operator | high | The operator asked for no console, script or secret to set again after the connection (his answer, 2026-12-26) | Operator steps between two reconnections |
| Like the rest of pragma | operator | medium | The operator asked for no new mechanism (his answer, 2026-12-26) | Whether each piece has a precedent in `apps/pragma/api/src/` |

## Decision

**The authorization-code flow, with a public API callback and a signed
`state`.** `POST /api/spotify/authorization` answers a signed-in member with
Spotify's approval address. Spotify returns the browser to
`GET /api/spotify/callback` on `https://pragma-music.fr`, the canonical
production host (`apps/pragma/cdk/lib/constructs/production-domain.ts`). The
callback has no session, so the `state` carries the member and an expiry,
signed with the `app_config` HMAC key as
`api/src/realtime/realtime-ticket.utils.ts` signs a ticket. The API exchanges
the code with the client secret and stores the token
(ADR-2026-12-26T0053). The only scope asked is `playlist-modify-public`.

## Consequences

- `+` The client secret and the token never reach a browser.
- `+` One approval serves the whole band.
- `-` pragma gains a public route. A forged or expired `state` is its only
  guard, so that check is a pure function with its own tests.
- `-` The connection works on production only. Spotify knows no preview
  address, so a preview shows the playlist entry dimmed, and the flow is tested
  against a fake Spotify.
- `-` Private playlists stay out of reach until the scope changes, which asks
  every connected account to approve again.
- `~` The registered address is an operator step, in
  `docs/operator-backlog/pragma-spotify-credentials.md`.

## Alternatives considered

### Option A — authorization code, API callback, signed state (chosen)

- **Raised by:** author
- **Summary:** As the Decision states.
- **Strengths:**
  - One band account, connected once (criterion 1).
  - No operator step after the address is registered (criterion 2).
  - The signature reuses the HMAC key and the shape of the realtime ticket, and
    the outbound calls land in the Spotify adapter (criterion 3).
- **Costs:** One public route.
- **Rationale:** It is the only option that passes the three criteria.

### Option B — PKCE in the browser, no secret (rejected)

- **Raised by:** author
- **Summary:** The site runs the flow itself and keeps the token in the
  browser.
- **Strengths:** No callback route on the API, no stored token on the server.
- **Costs:** The token lives in one browser. Each member, on each device,
  would connect an account, and Spotify accepts the owner and five listed
  users on a Personal app (Spotify's access tiers page, read 2026-12-26).
- **Rejection rationale:** It loses on the first criterion. It contradicts the
  operator's one account for the band.

### Option C — a site route receives the code and posts it to the API (rejected)

- **Raised by:** author
- **Summary:** Spotify returns to a page of the site. Once loaded, the page
  calls the API with the session cookie, which a same-site request carries.
- **Strengths:** The API route stays behind the member session.
- **Costs:** The code passes through site code and stays in the address until
  the page clears it. A `state` is still needed against a forged return. It is
  the first site route that reads a credential from its address.
- **Rejection rationale:** It loses on "like the rest of pragma". It would win
  if a public API route were ruled out.

### Option D — do nothing, the operator pastes a token (rejected)

- **Raised by:** author
- **Summary:** No flow in pragma. The operator obtains a refresh token with a
  script on his machine and stores it by hand.
- **Strengths:** No new route.
- **Costs:** A manual step every 180 days, and no member can change the
  account.
- **Rejection rationale:** It loses on the operator's own "nothing to do".

## Scores

|             | A — API callback | B — PKCE in the browser | C — site route | D — pasted token |
|---|---|---|---|---|
| Does it change the app for its users | ✓ one member connects, all export | ✗ each member and device connects | ✓ same as A | ✗ members cannot connect or change the account |
| Nothing for the operator to do | ✓ none after the address | ✓ none | ✓ none | ✗ a token by hand every 180 days |
| Like the rest of pragma | ✓ HMAC as the realtime ticket | ✗ a first token kept in the browser | ✗ a first credential read from a site address | ✓ no new code |

## Implementation pointers

- Spec: `docs/features/pragma/setlist-spotify-playlist/spec/spec.md`, *Types / domain model*
- Plan: `docs/features/pragma/setlist-spotify-playlist/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/pragma/api/src/realtime/realtime-ticket.utils.ts` (the signature to follow)
- Related ADRs: ADR-2026-12-26T0053 stores the token this flow obtains.
  ADR-2026-08-15T0234 puts the calls to Spotify in an adapter file.
  ADR-2026-09-15T2023 holds the client credentials this flow reuses.
