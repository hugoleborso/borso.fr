# Invariants of talos, in `api/src/focus`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Focus

- The focus holds three items at most.

Held by: `api/src/focus/focus.controller.test.ts` › refuses a fourth item with a French message
Held by: `api/src/focus/focus.schema.test.ts` › refuses a fourth item

- An item may name a topic. An item without one answers none, and a rank the
  new focus leaves empty keeps no topic.

Held by: `api/src/focus/focus.controller.test.ts` › stores the topic page of an item and answers it back, and none for an item without
Held by: `api/src/memory/memory-plans.core.test.ts` › fills the three ranks, blanking the ones the new focus leaves empty

## Focus candidate

- A missing or unreadable list of candidates shows no candidate.

Held by: `api/src/focus/focus-candidates.core.test.ts` › answers no candidate when the state is missing, unreadable or holds no list

- A candidate with an unusable title is dropped. An unusable reason, horizon
  or topic is blanked and the candidate kept, in the order it was written.

Held by: `api/src/focus/focus-candidates.core.test.ts` › drops a candidate with %s
Held by: `api/src/focus/focus-candidates.core.test.ts` › reads %s as null and keeps the candidate
Held by: `api/src/focus/focus-candidates.core.test.ts` › reads the French keys of the state into the English shape, in the order of the state
