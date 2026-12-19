# Invariants of pragma, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Assistant client

- A preview's copy of production holds no assistant.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Assistant grant

- The code that turns a member's consent into a grant works once.
Held by: `oauth.controller.test.ts` › runs the whole flow from a signed-out start: consent, code, tokens, and the code cannot be spent twice
- Two exchanges of one code at the same moment issue at most one grant, with no
  server error.
Held by: `oauth.controller.test.ts` › answers two racing exchanges of one code with no server error and issues at most one grant
- A token or a consent code is stored only as a one-way hash, never as it was
  handed out.
Held by: `oauth.controller.test.ts` › runs the whole flow from a signed-out start: consent, code, tokens, and the code cannot be spent twice
- Two renewals at the same moment renew at most once, with no server error.
Held by: `oauth.controller.test.ts` › answers two racing refreshes with no server error and renews at most once
- A grant issued before the move to Better Auth keeps renewing.
Held by: `oauth.controller.test.ts` › redeems and rotates a refresh token issued before the switch, with or without the resource
- The consent page is shown on every authorization, even to a member who
  already consented.
Held by: `oauth.controller.test.ts` › asks again on the consent page when a member who already consented authorizes again
- A password change ends every grant of the member.
Held by: `oauth.controller.test.ts` › ends every grant of a member who changes password
- Deleting a member deletes their grants and their unused codes.
Held by: `oauth.controller.test.ts` › deletes the grants and pending codes of a deleted member
- A preview's copy of production holds no grant and no code.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
