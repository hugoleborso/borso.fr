# Invariants of talos, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Assistant client

- One network address registers at most ten clients an hour, even when they
  arrive at once.
Held by: `oauth.controller.test.ts` › lets ten of eleven registrations sent at once from one address through
- Every grant stays listed, even when the sweep runs while its code is being
  exchanged, because the sweep spares a client consented to in the last 30
  days.
Held by: `oauth.controller.test.ts` › keeps a grant listed and revocable when the sweep runs during its code exchange

## Assistant grant

- A code issues one grant, even when two exchanges of it arrive at once.
Held by: `oauth.controller.test.ts` › spends a code once when two exchanges of it arrive at once
- One consent approval issues at most one code, even when sent twice at once.
Held by: `oauth.controller.test.ts` › issues one code when one consent assertion is sent twice at once
- Codes and tokens are stored only as hashes, so the database never holds a
  usable token.
Held by: `oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
- Every refresh replaces the refresh token. Replaying the one it replaced
  revokes the grant and is reported, since it means a token leaked.
Held by: `oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported
- Two refreshes of one token at once rotate it once, and the loser counts as
  a replay that revokes the grant.
Held by: `oauth.controller.test.ts` › rotates once when two refreshes of one token arrive at once, and the loser revokes the grant
- Réglages shows, per assistant, its last call to /mcp as its last use, never
  a refresh, written at most once every five minutes.
Held by: `oauth.controller.test.ts` › shows the last call to /mcp as the last use, never a refresh, written at most every five minutes
- A grant issued before the move to Better Auth keeps the last use it recorded.
Held by: `oauth.controller.test.ts` › keeps the last use a grant issued before the switch recorded
- A refresh token issued before the move to Better Auth still redeems and
  rotates, and the access token issued with it still opens the connector.
Held by: `oauth.controller.test.ts` › redeems and rotates a refresh token issued before the switch, and its access token still answers
