# Invariants of talos, in `api/src/memory`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Computed section

- Computed lines are never stored. A page read and written back keeps their
  headings in place and loses their lines.

Held by: `api/src/agent/agent-page.controller.test.ts` › stores no computed line when a page read is written back, the headings kept in place
Held by: `api/src/memory/memory-plans.core.test.ts` › stores a received body without the lines of the computed sections, their headings kept

- The owner never sees a hand-written copy of the list of related projects
  beside the one Talos computes.

Held by: `api/src/pages/pages.core.test.ts` › removes « Projets liés » up to the next heading when « Comprend » has lines

## Memory

- Closeness is a whole score from 0 to 5, or nothing. A 0 is a score, and no
  closeness is the absence of one.

Held by: `domain/closeness.core.test.ts` › runs from 0 to 5, one score per integer, and names the kind of a person
Held by: `api/src/agent/agent-closeness.controller.test.ts` › stores a 0 on a person, reads it back as 0 and renders it on the page

- Deleting a commitment removes it and every relation touching it, unlinks
  its todos, and records it all in one event it can be rebuilt from.

Held by: `api/src/agent/agent.controller.test.ts` › deletes the row and every relation touching it, unlinks its todos, and records it all in one event

- Two deletions of one commitment at once delete it once, record one event,
  and refuse the second.

Held by: `api/src/agent/agent.controller.test.ts` › deletes once and records one event when two deletions of one commitment land at once

- A relation or a todo never points at a commitment that is gone, even when
  added while it is being deleted.

Held by: `api/src/agent/agent.controller.test.ts` › deletes a relation added to the commitment while the deletion waits on it
Held by: `api/src/agent/agent.controller.test.ts` › refuses a relation from the commitment while its deletion is underway
Held by: `api/src/agent/agent.controller.test.ts` › unlinks a todo added to the commitment while the deletion waits on it
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo linked to the commitment while its deletion is underway

- A todo linked to a commitment the memory does not hold is refused and writes
  nothing.

Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo linked to a commitment the memory does not hold, writing nothing

- Updating a todo's extra pairs merges them in. A known key is replaced in
  place, a new one appended, an empty value removes its key, and the todo
  keeps its id.

Held by: `api/src/memory/memory-plans.core.test.ts` › merges the extra pairs, keeping the id and the pairs it does not name

- A pair holding a separator or a line break is refused, since a todo is
  written back as one line.

Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo.update extra pair holding a separator, naming the operation

- Two updates of one todo at once run one after the other, so neither loses
  the pairs of the other.

Held by: `api/src/agent/agent.controller.test.ts` › keeps both pairs when two todo.update extra land on one todo at once

- Deleting a draft flags it removed and deletes nothing. A status change and a
  removal sent at once both stick.

Held by: `api/src/memory/memory-plans.core.test.ts` › planDraftRemoval
Held by: `api/src/memory/memory-page.core.test.ts` › reads a draft flagged removed as hidden, and null or false as visible
Held by: `api/src/agent/agent.controller.test.ts` › keeps both a status change and a removal sent at once on one draft

- Removing a draft already removed answers unchanged and records no event.

Held by: `api/src/agent/agent.controller.test.ts` › answers unchanged without an event for a draft already removed
