# Invariants of talos, in `api/src/memory`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Computed section

Held by: `api/src/agent/agent-page.controller.test.ts` › stores no computed line when a page read is written back, the headings kept in place

- `dropComputedLines` removes their lines, and those of « Faits », « Historique » and « Relations », from a body an `entity.upsert` receives; `hideHandWrittenCopy` (`api/src/pages/pages.core.ts`) removes « Projets liés » from what the PWA reads.

## Memory

- The **closeness** of an entity (`proximite` in the front matter) is an integer or nothing. It runs from 0 to 5 for every kind (`CLOSENESS_SCALE`, `domain/closeness.core.ts`), and each level has a name the owner sees (`selectClosenessNameKey`, `site/src/lib/closeness-name.core.ts`). For a person: 0 « Contacts », 1 « Bonnes relations », 2 « Copains », 3 « Amis », 4 « Proches », 5 « Intimes ». For every other kind, where the score says how much the page matters to him: 0 « Périphérie », 1 « Contexte », 2 « Secondaire », 3 « Suivi », 4 « Important », 5 « Au cœur ». A 0 is a score, and no closeness is the absence of one.
- A **slug** is the repository path without `.md`, so every `[[…]]` link stays valid.
- A **memory event** records one applied operation (actor, token, run, before and after); a **change batch** remembers the answer to one idempotency key. An entity is archived and a todo is removed by a flag. A `commitment.delete` is the one operation that deletes rows: the `memory_commitment` row and every `memory_relation` whose `from_slug` or `to_slug` is its slug. The todos that named it keep living with a null `commitment_slug`. Its event has a null `after`, and a `before` holding the deleted row, its `relations` and the `todoIds` it unlinked, so the commitment can be rebuilt from the history.
Held by: `api/src/agent/agent.controller.test.ts` › deletes the row and every relation touching it, unlinks its todos, and records it all in one event
- A `commitment.delete` reads the commitment with `SELECT ... FOR UPDATE` before it deletes, and a `relation.add` or an `entity.rename` reads a commitment it names the same way (`countPagesWithSlugLockingCommitment`), as does a `todo.add` with a `commitmentSlug` (`findCommitmentForUpdate`). So two deletions of one commitment record one event and refuse the second, a relation never outlives the commitment it starts or ends at, and a todo never links to a commitment that is gone: a `todo.add` naming no commitment answers 404 `commitment-not-found` and writes nothing.
Held by: `api/src/agent/agent.controller.test.ts` › deletes once and records one event when two deletions of one commitment land at once
Held by: `api/src/agent/agent.controller.test.ts` › deletes a relation added to the commitment while the deletion waits on it
Held by: `api/src/agent/agent.controller.test.ts` › refuses a relation from the commitment while its deletion is underway
Held by: `api/src/agent/agent.controller.test.ts` › unlinks a todo added to the commitment while the deletion waits on it
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo linked to the commitment while its deletion is underway
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo linked to a commitment the memory does not hold, writing nothing
- `renderEntityPage` (`page-rendering.core.ts`) writes an entity back as the markdown file it came from.
- The **cutover** is the `memory_state` key that recorded the move from git to the database; it is only reported by `/status`.
- A `todo.update` with `extra` merges its pairs into the todo's stored pairs, in the order given: a pair replaces the value of the stored pair with the same key in place, or is appended when the key is new, and a pair with an empty value removes that key. Pairs the call does not name keep their order, and the todo keeps its id. Without `extra`, the stored pairs are unchanged. A key or a value holding `|` or a line break is refused with the operation's index, since the todo is written back as one line of ` | key: value` segments.
Held by: `api/src/memory/memory-plans.core.test.ts` › merges the extra pairs, keeping the id and the pairs it does not name
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo.update extra pair holding a separator, naming the operation
- A `todo.add`, a `todo.update` or a `todo.remove` reads the todo with `SELECT ... FOR UPDATE` before it writes, so two concurrent updates of one todo run one after the other and the second merges onto the first: neither loses the pairs of the other.
Held by: `api/src/agent/agent.controller.test.ts` › keeps both pairs when two todo.update extra land on one todo at once
- A `draft.delete` flags `memory_draft.removed` and deletes no row. A null `removed` reads as not removed (`isDraftVisible`, `memory-page.core.ts`). A `draft.delete` or a `draft.status` reads the draft with `SELECT ... FOR UPDATE` before it writes, so a status change and a removal landing at once never write the flag back to null.
Held by: `api/src/memory/memory-plans.core.test.ts` › planDraftRemoval
Held by: `api/src/agent/agent.controller.test.ts` › keeps both a status change and a removal sent at once on one draft
- An operation whose outcome carries `isRecorded: false` writes no memory event. Only a `draft.delete` on a draft already removed does.
Held by: `api/src/agent/agent.controller.test.ts` › answers unchanged without an event for a draft already removed
