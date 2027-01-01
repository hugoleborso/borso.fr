# Invariants of talos, in `api/src/memory`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Computed section

- Computed lines are never stored. A page read and written back keeps their
  headings in place and loses their lines.
Held by: `api/src/agent/agent.controller.test.ts` › stores a page without the lines of its computed sections, their headings kept

## Memory

- Closeness is a whole score from 0 to 5.
Held by: `api/src/agent/agent-closeness.controller.test.ts` › refuses a closeness of %s and stores nothing
- A fact, a relation or a proposal that ends before it starts is refused and
  writes nothing.
Held by: `api/src/agent/agent.controller.test.ts` › refuses a period that ends before it starts, on %s, and stores nothing of %o
- Every applied change records one event.
Held by: `api/src/agent/agent.controller.test.ts` › applies a batch, records one event per operation, and replays the same key without writing
- A batch sent again under the same key writes nothing a second time.
Held by: `api/src/agent/agent.controller.test.ts` › applies a batch, records one event per operation, and replays the same key without writing
- A batch that may still be running is answered 429, never as interrupted.
Held by: `api/src/agent/agent.controller.test.ts` › asks to send again a batch that may still be running, without calling it interrupted
- The events of one call keep the order of its operations.
Held by: `api/src/agent/agent.controller.test.ts` › lists the events of one call in the order of its operations, latest first
- Two sends of one batch at once apply it once, and the later one answers as a
  replay.
Held by: `api/src/agent/agent.controller.test.ts` › applies a batch once when two sends of it land at once, the later answering as a replay
- Archiving a page or removing a todo only flags it, and deletes no row.
Held by: `api/src/agent/agent.controller.test.ts` › archives a page and removes a todo by a flag, deleting no row
- Deleting a commitment removes it and every relation touching it, unlinks
  its todos, and records it all in one event it can be rebuilt from.
Held by: `api/src/agent/agent.controller.test.ts` › deletes the row and every relation touching it, unlinks its todos, and records it all in one event
- Two deletions of one commitment at once delete it once, record one event,
  and refuse the second.
Held by: `api/src/agent/agent.controller.test.ts` › deletes once and records one event when two deletions of one commitment land at once
- A relation never points at a commitment that is gone, even when added while
  it is being deleted.
Held by: `api/src/agent/agent.controller.test.ts` › deletes a relation added to the commitment while the deletion waits on it
- A todo never points at a commitment that is gone, even when added while it
  is being deleted.
Held by: `api/src/agent/agent.controller.test.ts` › unlinks a todo added to the commitment while the deletion waits on it
- A todo linked to a commitment the memory does not hold is refused and writes
  nothing.
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo linked to a commitment the memory does not hold, writing nothing
- Two updates of one todo at once run one after the other, so neither loses
  the pairs of the other.
Held by: `api/src/agent/agent.controller.test.ts` › keeps both pairs when two todo.update extra land on one todo at once
- Deleting a draft flags it removed and deletes nothing. A status change and a
  removal sent at once both stick.
Held by: `api/src/agent/agent.controller.test.ts` › keeps both a status change and a removal sent at once on one draft
- The pages of an export hold every row of every table, whatever the size of the
  memory, except a page renamed while the export runs, which can be missing.
Held by: `api/src/backups/export-restore.test.ts` › gives back every row of a memory larger than one Lambda answer, no answer near the limit
- A failed read of the page titles never fails a request, and the wide event
  says that it failed.
Held by: `page-titles.service.test.ts` › leaves %s %s answered without titles, and the event says so
- The run of an accepted proposal is launched before the proposal is named.
Held by: `page-titles.service.test.ts` › fires the run of an accepted proposal before it reads any title
