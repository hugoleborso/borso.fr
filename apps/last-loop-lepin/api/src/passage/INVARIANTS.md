# Invariants of last-loop-lepin, in `api/src/passage`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Station passage

- A runner holds one passage per loop and station, even when the same passage
  is recorded twice at once.
Held by: `passage.controller.test.ts` › keeps one passage when two organisers record the same passage at once
- A passage names a station the edition settings list.
Held by: `passage.controller.test.ts` › refuses a passage at a station the edition does not list with 400
- Only an organiser records or deletes a passage.
Held by: `passage.controller.test.ts` › are written by organisers only
