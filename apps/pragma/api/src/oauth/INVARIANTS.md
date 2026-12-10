# Invariants of pragma, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Assistant client

- An assistant holds no secret, whatever method it asked for.

Held by: `oauth.core.test.ts` › registers a public client named as it asked, whatever auth method it asked for

- An assistant proves itself at each sign-in with a one-time challenge.

Held by: `oauth.core.test.ts` › describes an authorization server for public clients using PKCE S256 only

- An assistant may come back only to a secure web address, or to this
  computer.

Held by: `oauth.controller.test.ts` › registers the clients Claude Code and Vibe describe, and refuses any other redirect address

- An assistant may come back to this computer on any port, because each
  terminal client picks its own port.

Held by: `redirect-uri.core.test.ts` › accepts a loopback address on any port against the same host, path and query

- Nobody is ever sent to an unknown assistant or to an address it did not
  register.

Held by: `oauth.controller.test.ts` › never redirects an unknown client or an unregistered address, and redirects other faults back

- One address may register ten assistants an hour. The eleventh is refused.

Held by: `oauth.controller.test.ts` › refuses the eleventh registration in an hour from one address and reports it

- An assistant older than 30 days that no member allowed is deleted when
  another registers, so the open sign-up cannot fill the storage.

Held by: `oauth.controller.test.ts` › sweeps clients older than 30 days that hold no grant when another registers

- The read-only reader never sees an assistant.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

- A preview's copy of production holds no assistant.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Assistant grant

- The code that turns a member's consent into a grant works once.

Held by: `oauth.controller.test.ts` › runs the whole flow: consent, code, tokens, and the code cannot be spent twice

- A consent code lives 60 seconds.

Held by: `oauth.core.test.ts` › lets a code live 60 seconds and an unused client 30 days

- A consent code is refused with a challenge other than the one it was made
  for, or once it has expired.

Held by: `oauth.controller.test.ts` › refuses a wrong verifier, an expired code and an unsupported grant type

- Two exchanges of one code at the same moment spend it once, with no server
  error.

Held by: `oauth.controller.test.ts` › spends a code once when two exchanges race, with no server error

- Access lasts one hour and the right to renew it 90 days.

Held by: `token.core.test.ts` › lets an access token live one hour and a refresh token 90 days

- Every renewal replaces both tokens.

Held by: `oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported

- Showing any older token again, however old, revokes the whole grant,
  because only a thief would hold one.

Held by: `oauth.controller.test.ts` › revokes the grant when a token two rotations old is replayed after a thief refreshed twice

- Two renewals at the same moment renew once, with no server error.

Held by: `oauth.controller.test.ts` › rotates a refresh token once when two refreshes race, with no server error

- A renewal shown by another assistant is refused and leaves the grant alive.

Held by: `oauth.controller.test.ts` › refuses a refresh presented by another client without revoking the grant

- A password change ends every grant of the member.

Held by: `oauth.controller.test.ts` › ends every grant of a member who changes password

- A member can revoke a grant from the Account page.

Held by: `api/src/mcp/mcp.controller.test.ts` › stops answering once the member revokes the grant on the Account page

- An assistant can revoke its own grant.

Held by: `oauth.controller.test.ts` › revokes a grant for a client that presents its token, and answers 200 for an unknown one

- Deleting a member deletes their grants and their unused codes.

Held by: `oauth.controller.test.ts` › deletes the grants and pending codes of a deleted member

- The read-only reader never sees a grant or a code.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

- A preview's copy of production holds no grant and no code.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
