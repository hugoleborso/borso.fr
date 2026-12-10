# Invariants of pragma, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Assistant client

- A preview's copy of production holds no assistant.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

## Assistant grant

- The code that turns a member's consent into a grant works once.
Held by: `oauth.controller.test.ts` › runs the whole flow: consent, code, tokens, and the code cannot be spent twice
- Two exchanges of one code at the same moment spend it once, with no server
  error.
Held by: `oauth.controller.test.ts` › spends a code once when two exchanges race, with no server error
- A token or a consent code is stored only as a one-way hash, never as it was
  handed out.
Held by: `oauth.controller.test.ts` › runs the whole flow: consent, code, tokens, and the code cannot be spent twice
- Two renewals at the same moment renew once, with no server error.
Held by: `oauth.controller.test.ts` › rotates a refresh token once when two refreshes race, with no server error
- A password change ends every grant of the member.
Held by: `oauth.controller.test.ts` › ends every grant of a member who changes password
- Deleting a member deletes their grants and their unused codes.
Held by: `oauth.controller.test.ts` › deletes the grants and pending codes of a deleted member
- A preview's copy of production holds no grant and no code.
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair
