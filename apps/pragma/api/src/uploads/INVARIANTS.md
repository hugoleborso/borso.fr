# Invariants of pragma, in `api/src/uploads`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Upload

- A preview never deletes a file from production.
Held by: `uploads.adapter.test.ts` › deletes from the own bucket only, even on a stage that reads takes from production
