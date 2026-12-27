# Invariants of pragma, in `api/src/audience`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Voting round

- Rounds belong to concerts, never to a practice.
Held by: `audience.controller.test.ts` › refuses a round on a practice, because rounds belong to concerts
- A concert runs one round at a time, even when two are asked for at the same
  moment.
Held by: `audience.controller.test.ts` › opens one round when two are asked for on the same concert at the same moment
- A closed round's winner joins the concert's audience choice once, even when
  two reads settle the round at the same moment.
Held by: `audience.controller.test.ts` › settles once at the close, appends one entry, and drops the winner from the pool
- A vote taken before the close counts, even when it is still being written as
  the round settles.
Held by: `audience.controller.test.ts` › counts a vote still being written when the round settles
- A winner deleted while the round settles joins no setlist, so no entry is left
  without a song.
Held by: `audience.controller.test.ts` › settles a round whose winner is being deleted, and appends no entry without a song
- Once a round settles, a vote or a retraction is refused, even one sent at the
  same moment.
Held by: `audience.controller.test.ts` › refuses a %s sent while the round settles
