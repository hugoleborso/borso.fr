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

## Song

- Deleting a song deletes its scores.
Held by: `songs.controller.test.ts` › cascades the mastery overrides on song delete
- Deleting a song takes it out of every setlist, and keeps the setlists.
Held by: `songs.controller.test.ts` › deletes the setlist entries naming a deleted song, and keeps the setlist
- Deleting a song keeps the composition it came from, and its sketch.
Held by: `songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
