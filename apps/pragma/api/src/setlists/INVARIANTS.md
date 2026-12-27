# Invariants of pragma, in `api/src/setlists`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Setlist

- The audience-choice setlist cannot be renamed, because its title is the
  band's promise to the room.
Held by: `api/src/audience/audience.controller.test.ts` › creates the audience-choice setlist at the first round and refuses to rename it
- A concert has one audience-choice setlist, even when two first rounds open
  at the same moment.
Held by: `api/src/audience/audience.controller.test.ts` › creates one audience-choice setlist when two first rounds are opened at the same moment
- When two members type over one field of one setlist, its name or its vote settings, they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one setlist, its name or its vote settings, both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
- A refused order of a setlist tells its author the name of the setlist.
Held by: `test/two-members.test.ts` › tells the author of a refused order the name of the setlist, and leaves the order of the other

## Session setlist link

- Two setlists joining one session at the same moment get a place each.
Held by: `setlists.controller.test.ts` › gives two setlists joining one session at the same moment a position each
- No link outlives its session, even one deleted while a setlist joins it.
Held by: `setlists.controller.test.ts` › leaves no link behind when the session is deleted while a setlist joins it
- No link outlives its setlist, even one deleted while it joins a session.
Held by: `setlists.controller.test.ts` › leaves no link to a setlist deleted while it was joining a session

## Setlist entry

- Deleting an entry closes the gap, so positions always run without a hole.
Held by: `setlists.controller.test.ts` › compacts positions after a delete
- A removed song put back returns after the songs and breaks it followed.
Held by: `api/src/idempotent-writes/given-ids.controller.test.ts` › puts a returned song after the songs and breaks it followed, one of them gone
- Two entries appended to one setlist at the same moment get a position each.
Held by: `setlists.controller.test.ts` › gives each of two entries appended at the same moment a position of its own
- Of two reorders sent to one setlist at the same moment, one applies whole,
  never a mix of both.
Held by: `setlists.controller.test.ts` › applies one of two reorders sent at the same moment whole, never a mix of both
- When two members give one setlist two different orders, the later one is
  refused and its author is told. The stored order stays as it is.
Held by: `setlists.controller.test.ts` › refuses the later of two different orders, whichever arrives first, and leaves the stored order
- An order still merges with a song removed meanwhile, whichever arrives first.
Held by: `setlists.controller.test.ts` › still merges an order with a removal made meanwhile, whichever arrives first
- An order applies to a setlist that changed meanwhile. A song it does not name
  stays right after the item it followed, and a song that is gone stays gone.
Held by: `setlists.controller.test.ts` › applies an order to a setlist whose songs changed meanwhile, and answers the order it wrote
- An append and a reorder landing at the same moment still leave every entry
  a position of its own.
Held by: `setlists.controller.test.ts` › keeps positions distinct when an append and a reorder land at the same moment
- An entry that names a song that is gone is refused, and writes nothing.
Held by: `setlist-entry.service.test.ts` › refuses a song that is gone whichever way it comes in, and writes nothing
- An entry changed to a song being deleted keeps its former song.
Held by: `setlists.controller.test.ts` › refuses to change an entry to a song being deleted, and keeps its former song
- A song deleted just after an entry changed to it takes the entry with it.
Held by: `setlists.controller.test.ts` › deletes an entry with the song it was just changed to
- An entry written while its setlist is deleted is refused, and leaves
  nothing behind.
Held by: `setlists.controller.test.ts` › refuses an entry for a setlist deleted while the entry was being written

- Songs sent twice under the same identifiers join the setlist once.
Held by: `api/src/idempotent-writes/given-ids.controller.test.ts` › adds a batch of songs once, under the identifiers it names
- An entry or a break never answers for a setlist it does not belong to.
Held by: `api/src/idempotent-writes/given-ids.controller.test.ts` › refuses an identifier that belongs to another setlist, and shows nothing of it
- When two members type over one field of one setlist entry they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one setlist entry both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first

## Setlist break

- Songs and breaks share one running order. Deleting either closes the gap.
Held by: `setlist-breaks.controller.test.ts` › compacts songs and breaks into one gapless run after either is deleted
- Breaks and songs added at the same moment each get a position of their own.
Held by: `setlist-breaks.controller.test.ts` › keeps every position distinct when a break lands while a song is appended
- Deleting a setlist deletes its breaks.
Held by: `setlist-breaks.controller.test.ts` › deletes the breaks of a deleted setlist
- When two members type over one field of one setlist break they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value

## Setlist playlist

- A setlist keeps one playlist, even when two members export it at the same
  moment.
Held by: `setlist-spotify-playlist.controller.test.ts` › creates one playlist when two members export the setlist at the same moment
- A song with source tracks puts each of them in the playlist, in order, in the
  song's place.
Held by: `setlist-spotify-playlist.controller.test.ts` › sends the source tracks of each song in order, in the place of the song
- A source track Spotify lacks is the only one left out of its song.
Held by: `setlist-spotify-playlist.controller.test.ts` › leaves out and counts only the source track Spotify lacks, and answers each date

## Vote

- A vote is deleted with the member who cast it.
Held by: `voting.controller.test.ts` › deletes the votes of a member with the member
- A vote is deleted with the song it names.
Held by: `voting.controller.test.ts` › deletes the votes of a song with the song
- A score that would pass the budget of its member is refused, even when two
  devices score at the same moment.
Held by: `voting.controller.test.ts` › refuses one of two scores sent at the same moment that pass the budget together
- A score or a close naming a song being deleted is refused, and leaves nothing
  behind.
Held by: `voting.controller.test.ts` › refuses a %s naming a song being deleted, and keeps no trace of the song
- A vote closes once. Of two closes sent at the same moment, one applies whole
  and the other is refused.
Held by: `voting.controller.test.ts` › applies one of two closes sent at the same moment, and refuses the other
- A song or a break added since the author of a close looked stays in the
  setlist, after the songs the close keeps, in the order it had.
Held by: `voting.controller.test.ts` › keeps the songs and the breaks added since its author looked, after the songs a close keeps
- A close over a song changed since its author looked is refused, and the
  setlist and the vote stay as they are.
Held by: `voting.controller.test.ts` › refuses a close over $change of a song changed since its author looked, and changes nothing
- A close over a break or an order changed since its author looked is refused,
  and the setlist and the vote stay as they are.
Held by: `voting.controller.test.ts` › refuses a close over $change changed since its author looked, and changes nothing
- A close never erases a note being written at the same moment.
Held by: `voting.controller.test.ts` › refuses a close when a note its author never saw is being written, and keeps the note
- A change of the number of songs alone never reopens a closed vote.
Held by: `voting.controller.test.ts` › keeps a vote closed when only its number of songs changes afterwards
