# Invariants of pragma, in `api/src/songs`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Chord chart

- Every save keeps a song's charts as a list, even an empty one, and never
  writes the old single chart.
Held by: `songs.controller.test.ts` › stores the chart list on every create, even an empty one, and never the old single chart

## Deezer track

- One Deezer track belongs to one song at most. A second song naming it is
  refused.
Held by: `songs.controller.test.ts` › refuses a second song naming a Deezer track another song holds, and names the holder
- Two songs claiming one track at the same moment end with one holder and one
  refusal.
Held by: `songs.controller.test.ts` › answers one create and one refusal when two creates onto one Deezer track race and a commit loses a conflict
- A save that changes a song's Deezer track and names no Spotify track never
  keeps the Spotify track of the old one, even when two saves race.
Held by: `songs.controller.test.ts` › never pairs the old Deezer track with the Spotify track of the new one when two saves race

## Spotify track

- The pass that fills in Spotify tracks never asks again about a song Spotify
  answered about, found or not.
Held by: `spotify-lookup-pass.service.test.ts` › stores a track or a dated absence for each song, and asks none of them again
- A save that changes a song's Deezer track clears the date of Spotify's answer
  about the old one.
Held by: `songs.controller.test.ts` › never pairs the old Deezer track with the Spotify track of the new one when two saves race
- An answer about a song's own track is dropped when a save changed the song's
  ISRCs while Spotify answered.
Held by: `spotify-lookup-pass.service.test.ts` › drops an answer about ISRCs a song with no Deezer track left meanwhile

## Source track

- A song holds source tracks or a Deezer track of its own, never both. A save
  naming both is refused.
Held by: `songs.controller.test.ts` › refuses a save naming %s
- A save naming source tracks alone removes the song's own track, with its
  album, its ISRCs and its Spotify track.
Held by: `songs.controller.test.ts` › removes the own track of a song when a save names source tracks only
- A save naming an own track alone on a song that holds source tracks is
  refused.
Held by: `songs.controller.test.ts` › refuses an own track alone on a song that holds source tracks, and takes it with an emptied list
- So is a save naming only the album, the ISRCs or the Spotify track of an own
  track.
Held by: `songs.controller.test.ts` › refuses %o alone on a song that holds source tracks, and takes it on one that holds none
- Two saves at once, one of each kind, leave the song with its source tracks
  alone.
Held by: `songs.controller.test.ts` › keeps the source tracks alone when a save of $kind waits for a save of the other kind
- A save emptying the duration of a song that holds source tracks brings their
  sum back.
Held by: `songs.controller.test.ts` › brings the sum back when a save empties the duration and names nothing else
- A duration a member typed stays until a save empties it. A save that names
  source tracks and no duration keeps it, and one that names an emptied
  duration takes the sum of the tracks it names.
Held by: `songs.controller.test.ts` › keeps a duration one member typed when another, who never saw it, removes a source track
- A save from the site never names a sum the form computed. It names a typed
  duration, an emptied one when the member takes back to the sum a typed one
  the phone held, and none otherwise.
Held by: `site/src/lib/queries/change-request-body.core.test.ts` › leaves the sum to the server when a member who saw no typed duration changes the source tracks
- A song holds 12 source tracks at most, and never one twice.
Held by: `songs.controller.test.ts` › refuses a save naming %s
- A source track can be the own track of another song, or one of its source
  tracks.
Held by: `songs.controller.test.ts` › takes a source track that is the own track of a song or a source track of another
- A save keeps Spotify's answer about each source track it keeps, even an
  answer written while the save waits.
Held by: `songs.controller.test.ts` › keeps a Spotify answer written while the save waits for the song
- The pass that fills in Spotify tracks never asks again about a source track
  Spotify answered about, found or not.
Held by: `spotify-lookup-pass.service.test.ts` › stores an answer on each source track of a song, and asks none of them again
- An answer about a source track lands on that track only, even when a save
  reorders or replaces the list while Spotify answers.
Held by: `spotify-lookup-pass.service.test.ts` › puts an answer on its own track when a save reorders and replaces tracks meanwhile
- An answer about a song's own track is dropped when the song took source
  tracks meanwhile.
Held by: `spotify-lookup-pass.service.test.ts` › drops an answer about the own track of a song that took source tracks meanwhile

## Song

- Deleting a song deletes its scores.
Held by: `songs.controller.test.ts` › cascades the mastery overrides on song delete
- Deleting a song takes it out of every setlist, and keeps the setlists.
Held by: `songs.controller.test.ts` › deletes the setlist entries naming a deleted song, and keeps the setlist
- Deleting a song keeps the composition it came from, and its sketch.
Held by: `songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
