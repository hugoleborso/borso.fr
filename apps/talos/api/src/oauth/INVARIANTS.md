# Invariants of talos, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Assistant client

- A redirect address is `https://`, or loopback `http://` on any port; any other is refused at registration.
Held by: `api/src/oauth/oauth.controller.test.ts` › registers a client with an https or loopback address, and refuses any other address
- One address registers ten clients an hour; the eleventh answers 429. A registration refused for its redirect address does not count.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses the eleventh registration in an hour from one address
Held by: `api/src/oauth/oauth.controller.test.ts` › lets ten of eleven registrations sent at once from one address through
Held by: `api/src/oauth/oauth.controller.test.ts` › lets ten clients an hour register from one address, whatever registrations it got refused
- A client older than 30 days that holds no grant is deleted when another client registers.
Held by: `api/src/oauth/oauth.controller.test.ts` › sweeps clients older than 30 days that hold no grant when another registers
- Every grant is listed and revocable, even when the sweep deleted its client while its code was being exchanged; it is then listed without a name.
Held by: `api/src/oauth/oauth.controller.test.ts` › keeps a grant listed and revocable when the sweep runs during its code exchange
Held by: `api/src/oauth/oauth.controller.test.ts` › lists a grant whose client row is gone with no name, and still revokes it
- An unknown client, an unregistered redirect address or a malformed request is sent to the site's own `/oauth/consent?error=<code>` page, never to the client's address.
Held by: `api/src/oauth/oauth.controller.test.ts` › never redirects an unknown client or an unregistered address to the client, and redirects other faults back

## Assistant grant

- Only a fresh passkey assertion of purpose `consent`, with user verification, issues a code. The session cookie is never read, and no cookie is set.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses an assertion made without user verification
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a login challenge at approval
Held by: `api/src/oauth/oauth.controller.test.ts` › sets no cookie on approval and keeps the session table as it was
- An approval counts against the same per-address attempt limit as sign-in.
Held by: `api/src/oauth/oauth.controller.test.ts` › shares the per-address attempt limit with sign-in
- A code works once, for its client, its redirect address and its PKCE verifier, for 60 seconds. Its claim and the grant it issues commit together.
Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
Held by: `api/src/oauth/oauth.controller.test.ts` › spends a code once when two exchanges of it arrive at once
- One consent assertion issues at most one code.
Held by: `api/src/oauth/oauth.controller.test.ts` › issues one code when one consent assertion is sent twice at once
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses a wrong verifier, an expired code and an unsupported grant type
- Only SHA-256 hashes of codes and tokens are stored.
Held by: `api/src/oauth/oauth.controller.test.ts` › runs the whole flow, and the code cannot be spent twice
- Every refresh rotates both tokens; any older refresh token of the family deletes the grant and is reported.
Held by: `api/src/oauth/oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported
Held by: `api/src/oauth/oauth.controller.test.ts` › revokes the grant when a token two rotations old is replayed
- Two refreshes of one token at once rotate it once; the loser counts as a replay and deletes the grant.
Held by: `api/src/oauth/oauth.controller.test.ts` › rotates once when two refreshes of one token arrive at once, and the loser revokes the grant
- A token, code, client or resource another authorization server issued is refused; only `https://talos.borso.fr/mcp` is an accepted resource.
Held by: `api/src/oauth/oauth.controller.test.ts` › refuses every token, code, client and resource another authorization server issued
- A revoked grant's tokens stop working at the next call, and a revocation always answers 200.
Held by: `api/src/oauth/oauth.controller.test.ts` › revokes one grant, and its access token answers 401 at the next call
Held by: `api/src/oauth/oauth.controller.test.ts` › always answers 200 to a revocation, and the revoked token stops working
Held by: `api/src/oauth/oauth.controller.test.ts` › answers invalid_request to a revocation that carries no token
