# Invariants of talos, in `api/src/commitments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Commitment

- A todo whose `engagement` names it claims it, and the agenda shows only the todo (`selectUnclaimedCommitments`).
- The list reads open ones only (`statut: ouvert`).
- The owner deletes one through `DELETE /api/commitments/:path`, a `commitment.delete` with `actor: "pwa"`. A path that names no commitment answers 404.
Held by: `api/src/commitments/commitments.controller.test.ts` › deletes the commitment with one pwa event, and it leaves the lists and the counts
Held by: `api/src/commitments/commitments.controller.test.ts` › answers 404 for a path that names no commitment, and for one already deleted
