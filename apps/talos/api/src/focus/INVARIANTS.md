# Invariants of talos, in `api/src/focus`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Focus

- The focus holds three items at most.

Held by: `focus.controller.test.ts` › refuses a fourth item with a French message

- An item may name a topic. An item without one answers none, and a rank the
  new focus leaves empty keeps no topic.

Held by: `api/src/memory/memory-plans.core.test.ts` › fills the three ranks, blanking the ones the new focus leaves empty

## Focus candidate

- A missing or unreadable list of candidates shows no candidate.

Held by: `focus-candidates.core.test.ts` › answers no candidate when the state is missing, unreadable or holds no list

- A candidate with an unusable title is dropped.

Held by: `focus-candidates.core.test.ts` › drops a candidate with %s

- An unusable reason, horizon or topic is blanked and the candidate kept.

Held by: `focus-candidates.core.test.ts` › reads %s as null and keeps the candidate

- Candidates are shown in the order they were written.

Held by: `focus-candidates.core.test.ts` › reads the French keys of the state into the English shape, in the order of the state
