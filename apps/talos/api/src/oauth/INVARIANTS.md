# Invariants of talos, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Assistant client

- A redirect address is `https://`, or loopback `http://` on any port; any other is refused at registration.
Held by: `api/src/oauth/oauth.controller.test.ts` › registers a client with an https or loopback address, and refuses any other address
- One address registers ten clients an hour; the eleventh answers 429.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses the eleventh registration in an hour from one address
- A client older than 30 days that holds no grant is deleted when another client registers.
Held by: `api/src/oauth/oauth.controller.test.ts` › sweeps clients older than 30 days that hold no grant when another registers
- An unknown client or an unregistered redirect address is answered with an error page, never a redirect.
Held by: `api/src/oauth/oauth.controller.test.ts` › never redirects an unknown client or an unregistered address, and redirects other faults back

## Assistant grant

- Only a fresh passkey assertion of purpose `consent`, with user verification, issues a code. The session cookie is never read, and no cookie is set.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses an assertion made without user verification
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a login challenge at approval
Held by: `api/src/oauth/oauth.controller.test.ts` › sets no cookie on approval and keeps the session table as it was
- An approval counts against the same per-address attempt limit as sign-in.
Held by: `api/src/oauth/oauth.controller.test.ts` › shares the per-address attempt limit with sign-in
- A code works once, for its client, its redirect address and its PKCE verifier, for 60 seconds.
Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a wrong verifier, an expired code and an unsupported grant type
- Only SHA-256 hashes of codes and tokens are stored.
Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
- Every refresh rotates both tokens; any older refresh token of the family deletes the grant and is reported.
Held by: `api/src/oauth/oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported
Held by: `api/src/oauth/oauth.controller.test.ts` › revokes the grant when a token two rotations old is replayed
- A token, code, client or resource another authorization server issued is refused; only `https://talos.borso.fr/mcp` is an accepted resource.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses every token, code, client and resource another authorization server issued
- A revoked grant's tokens stop working at the next call, and a revocation always answers 200.
Held by: `api/src/oauth/oauth.controller.test.ts` › revokes one grant, and its access token answers 401 at the next call
Held by: `api/src/oauth/oauth.controller.test.ts` › always answers 200 to a revocation, and the revoked token stops working
