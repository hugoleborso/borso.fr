# Invariants of pragma, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Assistant client

- A preview's copy of production holds no assistant.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
- An authorization for an unknown client or an unregistered address answers
  400 with a JSON error and redirects nowhere.
Held by: `oauth.controller.test.ts` › never redirects an unknown client or an unregistered address, and redirects other faults back

## Assistant grant

- The code that turns a member's consent into a grant works once, for one
  minute.
Held by: `oauth.controller.test.ts` › runs the whole flow from a signed-out start: consent, code, tokens, and the code cannot be spent twice
- Two exchanges of one code at the same moment issue exactly one grant, with
  no server error.
Held by: `oauth.controller.test.ts` › spends a code once when two exchanges race, with no server error
- A code whose claim keeps losing a commit conflict stays usable for a retry.
Held by: `oauth.controller.test.ts` › keeps a code for a retry when every attempt to claim it loses a commit conflict
- A token or a consent code is stored only as a one-way hash, never as it was
  handed out.
Held by: `oauth.controller.test.ts` › runs the whole flow from a signed-out start: consent, code, tokens, and the code cannot be spent twice
- Two renewals at the same moment never end the grant, and the renewed token
  keeps renewing.
Held by: `oauth.controller.test.ts` › answers two racing refreshes with no server error, and the renewed token keeps renewing
- A renewal sent again within two seconds of its rotation gets the same tokens
  back and keeps the grant.
Held by: `oauth.controller.test.ts` › answers a refresh sent again just under two seconds after its rotation with the same tokens, and keeps the grant
- More than three seconds after its rotation, a rotated token presented again
  revokes the grant.
Held by: `oauth.controller.test.ts` › revokes the grant when a rotated token comes back three seconds after its rotation
- A token several rotations old revokes the grant the same way.
Held by: `oauth.controller.test.ts` › revokes the grant when a token two rotations old is replayed after a thief refreshed twice
- A renewal presented by another client is refused and leaves the grant intact.
Held by: `oauth.controller.test.ts` › refuses a refresh presented by another client without revoking the grant
- A renewal whose rotation keeps losing a commit conflict leaves the refresh
  token usable.
Held by: `oauth.controller.test.ts` › keeps the refresh token usable when every attempt to rotate it loses a commit conflict
- A grant issued before the move to Better Auth keeps renewing.
Held by: `oauth.controller.test.ts` › redeems and rotates a refresh token issued before the switch, with or without the resource
- An access token issued before the move to Better Auth, and one renewed from
  a grant issued before it, both reach the assistant tools.
Held by: `oauth.controller.test.ts` › answers /mcp for an access token copied from before the switch and for one rotated from a copied grant
- The consent page is shown on every authorization, even to a member who
  already consented.
Held by: `oauth.controller.test.ts` › asks again on the consent page when a member who already consented authorizes again
- A password change ends every grant of the member.
Held by: `oauth.controller.test.ts` › ends every grant of a member who changes password
- A password change ends the grants before the password itself changes, so a
  failure partway never leaves a new password beside a live grant.
Held by: `oauth.controller.test.ts` › ends every grant before the password changes, so losing the password write leaves none alive
- Deleting a member deletes their grants and their unused codes.
Held by: `oauth.controller.test.ts` › deletes the grants and pending codes of a deleted member
- A preview's copy of production holds no grant and no code.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
