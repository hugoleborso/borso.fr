# Invariants of pragma, in `api/src/setlists`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Setlist

- A setlist can be written before it has a name or a session, because it is
  often written in a hurry.

Held by: `setlists.schema.test.ts` › takes a setlist belonging to no session yet, with no name

- A rename without a name is refused, so the current name is never erased by
  accident.

Held by: `setlists.schema.test.ts` › refuses a missing name, which would erase the current one by accident

- A setlist created on a session that does not exist is refused.

Held by: `setlists.controller.test.ts` › refuses to create a setlist on a session that does not exist

- One setlist can be played at several sessions, and is listed under each.

Held by: `setlists.controller.test.ts` › plays one setlist in two sessions, and lists it under both

- The audience-choice setlist is made at the first voting round of a concert
  and cannot be renamed, because its title is the band's promise to the room.

Held by: `setlists.core.test.ts` › refuses to rename the audience-choice setlist

- A concert has one audience-choice setlist, even when two first rounds open
  at the same moment.

Held by: `setlists.core.test.ts` › names the audience-choice setlist after its concert, so the key allows one per concert

## Session setlist link

- A setlist is attached to a session once, however many times it is added.

Held by: `setlists.schema.test.ts` › identifies a link by the session and the setlist, so one pair is stored once

- The setlists of a session keep the order they were attached in, even when
  two join at the same moment.

Held by: `setlists.controller.test.ts` › carries several setlists on one session, in the order they were attached

- Taking a setlist off one session leaves it on the others.

Held by: `setlists.controller.test.ts` › detaches a setlist from one session and leaves it in the other

- No link outlives its session or its setlist, even when one is deleted while
  the setlist joins.

Held by: `setlists.controller.test.ts` › leaves no link behind when the session is deleted while a setlist joins it

## Setlist status

- A setlist never put to a vote reads as closed to voting.

Held by: `voting.controller.test.ts` › reads a setlist that was never voted on as locked

- A vote with no target song count aims at the default count.

Held by: `voting.core.test.ts` › falls back to the default target when the setlist names none

- Closing a vote turns it into an ordinary setlist, in the order the band
  handed. Reopening it keeps every vote.

Held by: `voting.controller.test.ts` › closes a vote into an ordinary setlist, in the order it was handed

## Setlist entry

- A new entry goes after the last item of the setlist, song or break.

Held by: `setlist-breaks.controller.test.ts` › appends a new song after the last item, past a trailing break

- Deleting an entry closes the gap, so positions always run without a hole.

Held by: `setlists.controller.test.ts` › compacts positions after a delete

- A reorder is refused unless it names exactly the items already in the
  setlist, each once, so a stale screen never loses or doubles a song.

Held by: `setlists.controller.test.ts` › refuses a reorder payload whose ids do not match the current set

- An entry's energy stays on the scale of 1 to 10, and its capo between 0 and
  11.

Held by: `setlists.schema.test.ts` › refuses an energy outside the scale

- Two writes to one setlist at the same moment never mix. Two appends get a
  position each, and of two reorders one applies whole.

Held by: `setlists.controller.test.ts` › applies one of two reorders sent at the same moment whole, never a mix of both

- No entry outlives its setlist, even one written while the setlist is
  deleted.

Held by: `setlists.controller.test.ts` › refuses an entry for a setlist deleted while the entry was being written

## Setlist break

- A break goes right after the song it names, and knows how many songs are
  played before it.

Held by: `setlist-breaks.controller.test.ts` › places a break after the song it names, and counts the songs played before it

- Songs and breaks share one running order. Deleting either closes the gap.

Held by: `setlist-breaks.controller.test.ts` › compacts songs and breaks into one gapless run after either is deleted

- A reorder that names the songs only keeps every break in its slot. One that
  names the breaks too moves them.

Held by: `setlist-breaks.controller.test.ts` › keeps every break in its slot when a reorder names the songs only

- Deleting a setlist, or closing its vote again, deletes its breaks.

Held by: `voting.controller.test.ts` › drops the breaks of a setlist whose vote closes again

## Vote

- A member gives each song of a setlist one score, from 0 to 3 points.

Held by: `setlists.schema.test.ts` › keys a vote on the setlist, the member and the song

- A score of 0 takes the song back off the member's ballot.

Held by: `voting.controller.test.ts` › takes a song back off when it is scored zero

- A score on a setlist that is not open to voting is refused.

Held by: `voting.controller.test.ts` › refuses a score on a setlist that is not in its voting phase

- A vote is deleted with the member who cast it and with the song it names.

Held by: `voting.controller.test.ts` › deletes the votes of a member with the member

## Vote budget

- A member has three points per song the band wants out of the vote.

Held by: `voting.core.test.ts` › gives three points per targeted song

- A score beyond what is left is refused, and the refusal says what is left.
  Rescoring a song frees the points it already held.

Held by: `voting.controller.test.ts` › refuses a score beyond the budget and says what is left
