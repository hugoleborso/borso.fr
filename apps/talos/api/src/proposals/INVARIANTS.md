# Invariants of talos, in `api/src/proposals`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Proposal

- An acceptance fires a run for Talos to act on. A refusal is recorded and
  fires nothing.

Held by: `api/src/proposals/proposals.controller.test.ts` › records the chosen option in the decision line and fires the routine
Held by: `api/src/proposals/proposals.controller.test.ts` › records a refusal in the memory without firing the routine

- A cancellation takes back a decision before Talos acts on it. The proposal
  is open again, the history keeps the decision, and nothing fires.

Held by: `api/src/proposals/proposals.controller.test.ts` › cancels a decision in the memory without firing anything
Held by: `api/src/proposals/proposals.core.test.ts` › puts the proposal back to proposee and keeps the decision in the history

- Choosing an option is an acceptance that names it. An option the proposal
  does not offer, or no choice when it has options, records nothing.

Held by: `api/src/proposals/proposals.controller.test.ts` › records the chosen option in the decision line and fires the routine
Held by: `api/src/proposals/proposals.controller.test.ts` › refuses a proposal with options without a choice, and offers the choices again after a cancellation
Held by: `api/src/proposals/proposals.controller.test.ts` › answers 400 and records nothing for %s
