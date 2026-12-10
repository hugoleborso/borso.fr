# Invariants of pragma, in `api/src/setlists`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Setlist

- A setlist can be written before it has a name or a session, because it is
  often written in a hurry.

Held by: `api/src/setlists/setlists.schema.test.ts` › takes a setlist belonging to no session yet, with no name

- A rename without a name is refused, so the current name is never erased by
  accident.

Held by: `api/src/setlists/setlists.schema.test.ts` › refuses a missing name, which would erase the current one by accident

- A setlist created on a session that does not exist is refused.

Held by: `api/src/setlists/setlists.controller.test.ts` › refuses to create a setlist on a session that does not exist

- One setlist can be played at several sessions, and is listed under each.

Held by: `api/src/setlists/setlists.controller.test.ts` › plays one setlist in two sessions, and lists it under both

- The audience-choice setlist is made at the first voting round of a concert
  and cannot be renamed, because its title is the band's promise to the room.

Held by: `api/src/audience/audience.controller.test.ts` › creates the audience-choice setlist at the first round and refuses to rename it
Held by: `api/src/setlists/setlists.core.test.ts` › refuses to rename the audience-choice setlist

- A concert has one audience-choice setlist, even when two first rounds open
  at the same moment.

Held by: `api/src/audience/audience.controller.test.ts` › creates one audience-choice setlist when two first rounds are opened at the same moment
Held by: `api/src/setlists/setlists.core.test.ts` › names the audience-choice setlist after its concert, so the key allows one per concert

## Session setlist link

- A setlist is attached to a session once, however many times it is added.

Held by: `api/src/setlists/setlists.schema.test.ts` › identifies a link by the session and the setlist, so one pair is stored once

- The setlists of a session keep the order they were attached in, even when
  two join at the same moment.

Held by: `api/src/setlists/setlists.controller.test.ts` › carries several setlists on one session, in the order they were attached
Held by: `api/src/setlists/setlists.controller.test.ts` › gives two setlists joining one session at the same moment a position each

- Taking a setlist off one session leaves it on the others.

Held by: `api/src/setlists/setlists.controller.test.ts` › detaches a setlist from one session and leaves it in the other

- No link outlives its session or its setlist, even when one is deleted while
  the setlist joins.

Held by: `api/src/setlists/setlists.controller.test.ts` › leaves no link behind when the session is deleted while a setlist joins it
Held by: `api/src/setlists/setlists.controller.test.ts` › leaves no link to a setlist deleted while it was joining a session

## Setlist status

- A setlist never put to a vote reads as closed to voting.

Held by: `api/src/setlists/voting.controller.test.ts` › reads a setlist that was never voted on as locked

- A vote with no target song count aims at the default count.

Held by: `api/src/setlists/voting.core.test.ts` › falls back to the default target when the setlist names none

- Closing a vote turns it into an ordinary setlist, in the order the band
  handed. Reopening it keeps every vote.

Held by: `api/src/setlists/voting.controller.test.ts` › closes a vote into an ordinary setlist, in the order it was handed
Held by: `api/src/setlists/voting.controller.test.ts` › reopens a closed vote with every point still posted

## Setlist entry

- A new entry goes after the last item of the setlist, song or break.

Held by: `api/src/setlists/setlists.controller.test.ts` › appends entries with increasing positions
Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › appends a new song after the last item, past a trailing break

- Deleting an entry closes the gap, so positions always run without a hole.

Held by: `api/src/setlists/setlists.controller.test.ts` › compacts positions after a delete

- A reorder is refused unless it names exactly the items already in the
  setlist, each once, so a stale screen never loses or doubles a song.

Held by: `api/src/setlists/setlists.controller.test.ts` › refuses a reorder payload whose ids do not match the current set

- An entry's energy stays on the scale of 1 to 10, and its capo between 0 and
  11.

Held by: `api/src/setlists/setlists.schema.test.ts` › refuses an energy outside the scale
Held by: `api/src/setlists/setlists.schema.test.ts` › refuses a capo outside the frets a capo reaches

- Two writes to one setlist at the same moment never mix. Two appends get a
  position each, and of two reorders one applies whole.

Held by: `api/src/setlists/setlists.controller.test.ts` › gives each of two entries appended at the same moment a position of its own
Held by: `api/src/setlists/setlists.controller.test.ts` › applies one of two reorders sent at the same moment whole, never a mix of both
Held by: `api/src/setlists/setlists.controller.test.ts` › keeps positions distinct when an append and a reorder land at the same moment

- No entry outlives its setlist, even one written while the setlist is
  deleted.

Held by: `api/src/setlists/setlists.controller.test.ts` › answers 404 when writing the entries of a setlist that does not exist
Held by: `api/src/setlists/setlists.controller.test.ts` › refuses an entry for a setlist deleted while the entry was being written
Held by: `api/src/setlists/setlists.controller.test.ts` › deletes a setlist with its entries and its links

## Setlist break

- A break goes right after the song it names, and knows how many songs are
  played before it.

Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › places a break after the song it names, and counts the songs played before it

- Songs and breaks share one running order. Deleting either closes the gap.

Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › compacts songs and breaks into one gapless run after either is deleted
Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › keeps every position distinct when a break lands while a song is appended

- A reorder that names the songs only keeps every break in its slot. One that
  names the breaks too moves them.

Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › keeps every break in its slot when a reorder names the songs only
Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › moves a break when a reorder names it beside the songs

- Deleting a setlist, or closing its vote again, deletes its breaks.

Held by: `api/src/setlists/setlist-breaks.controller.test.ts` › deletes the breaks of a deleted setlist
Held by: `api/src/setlists/voting.controller.test.ts` › drops the breaks of a setlist whose vote closes again

## Vote

- A member gives each song of a setlist one score, from 0 to 3 points.

Held by: `api/src/setlists/setlists.schema.test.ts` › keys a vote on the setlist, the member and the song
Held by: `api/src/setlists/setlists.schema.test.ts` › caps a score at three points and refuses a negative one

- A score of 0 takes the song back off the member's ballot.

Held by: `api/src/setlists/voting.core.test.ts` › removes a vote scored zero and stores every other score
Held by: `api/src/setlists/voting.controller.test.ts` › takes a song back off when it is scored zero

- A score on a setlist that is not open to voting is refused.

Held by: `api/src/setlists/voting.controller.test.ts` › refuses a score on a setlist that is not in its voting phase

- A vote is deleted with the member who cast it and with the song it names.

Held by: `api/src/setlists/voting.controller.test.ts` › deletes the votes of a member with the member
Held by: `api/src/setlists/voting.controller.test.ts` › deletes the votes of a song with the song

## Vote budget

- A member has three points per song the band wants out of the vote.

Held by: `api/src/setlists/voting.core.test.ts` › gives three points per targeted song

- A score beyond what is left is refused, and the refusal says what is left.
  Rescoring a song frees the points it already held.

Held by: `api/src/setlists/voting.controller.test.ts` › refuses a score beyond the budget and says what is left
Held by: `api/src/setlists/voting.core.test.ts` › frees the points a song already held when it is rescored
