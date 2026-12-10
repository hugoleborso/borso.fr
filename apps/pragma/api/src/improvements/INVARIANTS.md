# Invariants of pragma, in `api/src/improvements`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Improvement

- A new improvement is an idea unless the member files it as a bug, and its
  author is the signed-in member.

Held by: `api/src/improvements/improvements.controller.test.ts` › files a new improvement as an idea authored by the signed-in member
Held by: `api/src/improvements/improvements.controller.test.ts` › files a bug report, lists it as one and turns it back into an idea

- An improvement filed before bug reports existed counts as an idea.

Held by: `api/src/improvements/improvements.controller.test.ts` › reads a row filed before the kind column existed as an idea

- The backlog lists open statuses first, the most voted first inside a
  status, then the oldest first.

Held by: `api/src/improvements/improvements.controller.test.ts` › ranks the open statuses first and the most voted first inside a status
Held by: `domain/improvement.core.test.ts` › breaks a tie with the older one first, reading a string or a Date alike

- Deleting an improvement deletes its votes.

Held by: `api/src/improvements/improvements.controller.test.ts` › deletes an improvement with its votes and answers 404 the second time

## Improvement vote

- A member either wants an improvement or does not. Voting twice still
  counts once, and there are no points to spend.

Held by: `api/src/improvements/improvements.controller.test.ts` › counts one vote per member, however many times it is cast
Held by: `api/src/improvements/improvements.schema.test.ts` › is keyed on the improvement and the member, so a member votes once
