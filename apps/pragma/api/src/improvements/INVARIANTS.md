# Invariants of pragma, in `api/src/improvements`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Improvement

- Deleting an improvement deletes its votes.
Held by: `improvements.controller.test.ts` › deletes an improvement with its votes and answers 404 the second time
