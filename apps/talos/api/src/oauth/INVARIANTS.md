# Invariants of talos, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Assistant client

- A client may register only a secure web address, or a loopback address on
  any port, as its redirect address. Any other is refused.

Held by: `api/src/oauth/oauth.controller.test.ts` › registers a client with an https or loopback address, and refuses any other address

- One network address registers at most ten clients an hour, even when they
  arrive at once. A registration refused for its redirect address does not count.

Held by: `api/src/oauth/oauth.controller.test.ts` › refuses the eleventh registration in an hour from one address
Held by: `api/src/oauth/oauth.controller.test.ts` › lets ten of eleven registrations sent at once from one address through
Held by: `api/src/oauth/oauth.controller.test.ts` › lets ten clients an hour register from one address, whatever registrations it got refused

- A client older than thirty days that holds no grant is swept away when
  another client registers.

Held by: `api/src/oauth/oauth.controller.test.ts` › sweeps clients older than 30 days that hold no grant when another registers

- Every grant stays listed and revocable, even when the sweep removed its
  client while its code was being exchanged.

Held by: `api/src/oauth/oauth.controller.test.ts` › keeps a grant listed and revocable when the sweep runs during its code exchange
Held by: `api/src/oauth/oauth.controller.test.ts` › lists a grant whose client row is gone with no name, and still revokes it

- An unknown client or an unregistered redirect address is sent to the site's
  own error page, never to the address the request gave.

Held by: `api/src/oauth/oauth.controller.test.ts` › never redirects an unknown client or an unregistered address to the client, and redirects other faults back

## Assistant grant

- Only a fresh passkey approval made for consent, with user verification,
  issues a code. Approval never reads the session cookie and sets no cookie.

Held by: `api/src/oauth/oauth.controller.test.ts` › refuses an assertion made without user verification
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a login challenge at approval
Held by: `api/src/oauth/oauth.controller.test.ts` › sets no cookie on approval and keeps the session table as it was

- An approval counts against the same per-address attempt limit as sign-in.

Held by: `api/src/oauth/oauth.controller.test.ts` › shares the per-address attempt limit with sign-in

- A code works once, for its own client, redirect address and verifier, and
  only for 60 seconds. Two exchanges of one code at once issue one grant.

Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
Held by: `api/src/oauth/oauth.controller.test.ts` › spends a code once when two exchanges of it arrive at once
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a wrong verifier, an expired code and an unsupported grant type

- One consent approval issues at most one code, even when sent twice at once.

Held by: `api/src/oauth/oauth.controller.test.ts` › issues one code when one consent assertion is sent twice at once

- Codes and tokens are stored only as hashes, so the database never holds a
  usable token.

Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice

- Every refresh replaces both tokens. Replaying any older refresh token
  revokes the grant and is reported, since it means a token leaked.

Held by: `api/src/oauth/oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported
Held by: `api/src/oauth/oauth.controller.test.ts` › revokes the grant when a token two rotations old is replayed

- Two refreshes of one token at once rotate it once, and the loser counts as
  a replay that revokes the grant.

Held by: `api/src/oauth/oauth.controller.test.ts` › rotates once when two refreshes of one token arrive at once, and the loser revokes the grant

- A token, code, client or resource that another authorization server issued
  is refused. Talos accepts only its own connector as a resource.

Held by: `api/src/oauth/oauth.controller.test.ts` › refuses every token, code, client and resource another authorization server issued

- A revoked grant's tokens stop working at the next call. A revocation answers
  200 whatever token it names, and one naming no token is refused.

Held by: `api/src/oauth/oauth.controller.test.ts` › revokes one grant, and its access token answers 401 at the next call
Held by: `api/src/oauth/oauth.controller.test.ts` › always answers 200 to a revocation, and the revoked token stops working
Held by: `api/src/oauth/oauth.controller.test.ts` › answers invalid_request to a revocation that carries no token
