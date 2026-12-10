# Invariants of pragma, in `api/src/sessions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Concert

- A concert refuses a field that belongs to a practice, rather than dropping
  it without a word.

Held by: `api/src/sessions/sessions.schema.test.ts` › refuses a field it does not own, rather than dropping it silently

- A concert's capacity is never negative and never more than a room can
  hold.

Held by: `api/src/sessions/sessions.schema.test.ts` › refuses a capacity outside what a room can hold

- A concert is still to come only while its start is later than now. One
  starting this very moment has started.

Held by: `domain/upcoming-concerts.core.test.ts` › treats a concert starting exactly now as already started

## Practice

- A practice refuses a field that belongs to a concert, such as a venue.

Held by: `api/src/sessions/sessions.schema.test.ts` › refuses a venue, which belongs to the other kind

## Session

- A session that mixes the fields of a concert and of a practice is refused.

Held by: `api/src/sessions/sessions.controller.test.ts` › rejects a payload that mixes concert-only with practice-only fields

- Sessions are listed with the coming ones first, nearest at the top, then
  the past ones, newest first.

Held by: `api/src/sessions/sessions.controller.test.ts` › lists coming sessions first, nearest at the top, then past ones
Held by: `domain/session-schedule.core.test.ts` › keeps the sessions of past days, newest first

- A session stays coming for its whole day in Paris, so a practice from this
  morning is still the next one until midnight.

Held by: `domain/session-schedule.core.test.ts` › keeps a session from earlier today as the next one until midnight
Held by: `domain/session-schedule.core.test.ts` › turns over at midnight in Paris while it is still the same day in UTC

- Deleting a session keeps its setlists, its takes and its tasks. They only
  stop naming it.

Held by: `api/src/sessions/sessions.controller.test.ts` › detaches the setlists on session delete, and keeps them
Held by: `api/src/takes/takes.controller.test.ts` › deleting the session keeps its takes and clears their session
Held by: `api/src/tasks/tasks.controller.test.ts` › keeps a task and drops its session when the session is deleted
