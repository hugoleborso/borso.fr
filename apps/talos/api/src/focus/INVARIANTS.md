# Invariants of talos, in `api/src/focus`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Focus

- `focusUpdateSchema` refuses more than three items.
- The pure parsing and writing rules are in `domain/focus.core.ts`. The « Focus » screen writes the focus through `PUT /api/focus`, and the agent through `focus.replace`.
- A focus item may carry `topic`, held to the same one-line text rule as `why`. An item stored without it answers no `topic`, and a rank the new focus leaves empty stores a null `topic`.
Held by: `api/src/focus/focus.controller.test.ts` › stores the topic page of an item and answers it back, and none for an item without
Held by: `api/src/memory/memory-plans.core.test.ts` › fills the three ranks, blanking the ones the new focus leaves empty

## Focus candidate

- `GET /api/focus/candidates` reads the state `focus_candidats` and never writes it. A missing state, one that is not JSON or one without a list `candidats` answers `{ generatedAt: null, candidates: [] }`.
- A candidate whose title fails the focus title rule is dropped. A `why` failing the text rule, a `horizon` that is not `AAAA-MM-JJ` and a `sujet` that is not a one-line text read as `null`. Candidates keep the order of the state.
Held by: `api/src/focus/focus-candidates.core.test.ts` › answers no candidate when the state is missing, unreadable or holds no list
Held by: `api/src/focus/focus-candidates.core.test.ts` › drops a candidate with %s
Held by: `api/src/focus/focus-candidates.core.test.ts` › reads %s as null and keeps the candidate
