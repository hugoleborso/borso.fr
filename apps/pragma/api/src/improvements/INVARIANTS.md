# Invariants of pragma, in `api/src/improvements`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Improvement

- A new improvement is an idea, and its author is the signed-in member.

Held by: `improvements.controller.test.ts` › files a new improvement as an idea authored by the signed-in member

- A member can file an improvement as a bug and turn it back into an idea.

Held by: `improvements.controller.test.ts` › files a bug report, lists it as one and turns it back into an idea

- An improvement filed before bug reports existed counts as an idea.

Held by: `improvements.controller.test.ts` › reads a row filed before the kind column existed as an idea

- The backlog lists open statuses first, and the most voted first inside a
  status.

Held by: `improvements.controller.test.ts` › ranks the open statuses first and the most voted first inside a status

- Two improvements with as many votes are listed oldest first.

Held by: `domain/improvement.core.test.ts` › breaks a tie with the older one first, reading a string or a Date alike

- Deleting an improvement deletes its votes.

Held by: `improvements.controller.test.ts` › deletes an improvement with its votes and answers 404 the second time

## Improvement vote

- A member either wants an improvement or does not. Voting twice still
  counts once, and there are no points to spend.

Held by: `improvements.controller.test.ts` › counts one vote per member, however many times it is cast
