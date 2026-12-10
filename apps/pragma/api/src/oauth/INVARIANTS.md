# Invariants of pragma, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Assistant client

- An assistant holds no secret. It proves itself at each sign-in with a
  one-time challenge, whatever method it asked for.

Held by: `oauth.core.test.ts` › registers a public client named as it asked, whatever auth method it asked for

- An assistant may come back only to a secure web address, or to this
  computer on any port, because each terminal client picks its own port.

Held by: `redirect-uri.core.test.ts` › accepts a loopback address on any port against the same host, path and query

- Nobody is ever sent to an unknown assistant or to an address it did not
  register.

Held by: `oauth.controller.test.ts` › never redirects an unknown client or an unregistered address, and redirects other faults back

- One address may register ten assistants an hour. The eleventh is refused.

Held by: `oauth.controller.test.ts` › refuses the eleventh registration in an hour from one address and reports it

- An assistant older than 30 days that no member allowed is deleted when
  another registers, so the open sign-up cannot fill the storage.

Held by: `oauth.controller.test.ts` › sweeps clients older than 30 days that hold no grant when another registers

- A preview's copy of production and the read-only reader never see an
  assistant.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

## Assistant grant

- The code that turns a member's consent into a grant works once, for 60
  seconds, and only for the assistant, address and challenge it was made for.

Held by: `token.core.test.ts` › accepts the client, address and verifier the code was issued for, before it expires

- Two exchanges of one code at the same moment spend it once, with no server
  error.

Held by: `oauth.controller.test.ts` › spends a code once when two exchanges race, with no server error

- Access lasts one hour and the right to renew it 90 days.

Held by: `token.core.test.ts` › lets an access token live one hour and a refresh token 90 days

- Every renewal replaces both tokens. Showing any older token again, however
  old, revokes the whole grant, because only a thief would hold one.

Held by: `oauth.controller.test.ts` › rotates the refresh token, and a replay of the old one revokes the grant and is reported

- Two renewals at the same moment renew once, with no server error.

Held by: `oauth.controller.test.ts` › rotates a refresh token once when two refreshes race, with no server error

- A renewal shown by another assistant is refused and leaves the grant alive.

Held by: `oauth.controller.test.ts` › refuses a refresh presented by another client without revoking the grant

- A password change ends every grant of the member, as it ends every
  sign-in.

Held by: `oauth.controller.test.ts` › ends every grant of a member who changes password

- A member can revoke a grant from the Account page, and an assistant can
  revoke its own.

Held by: `oauth.controller.test.ts` › revokes a grant for a client that presents its token, and answers 200 for an unknown one

- Deleting a member deletes their grants and their unused codes.

Held by: `oauth.controller.test.ts` › deletes the grants and pending codes of a deleted member

- A preview's copy of production and the read-only reader never see a grant
  or a code.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email
