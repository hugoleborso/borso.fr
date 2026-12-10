# Invariants of pragma, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Member credential

- A username is stored trimmed and lowercase, so a member signs in however
  they typed its case.
Held by: `credentials.repository.test.ts` › stores a new username trimmed and lowercase, so the member signs in as typed
- Changing a password signs that member out of every other browser.
Held by: `auth.controller.test.ts` › changes a password, keeps that member signed in here and drops their other browsers
- Recovering a password signs the member out everywhere else.
Held by: `auth.controller.test.ts` › drops the sessions the member had open elsewhere when they recover
- Deleting a member deletes their credential.
Held by: `credentials.repository.test.ts` › deletes a member credential with the member it belongs to
