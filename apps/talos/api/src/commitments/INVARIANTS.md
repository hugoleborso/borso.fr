# Invariants of talos, in `api/src/commitments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Commitment

- The list shows open commitments only.

Held by: `commitments.controller.test.ts` › lists the open stored commitments only

- The owner can delete a commitment, which then leaves every list and count.
  A path that names no commitment answers not found.

Held by: `commitments.controller.test.ts` › answers 404 for a path that names no commitment, and for one already deleted
