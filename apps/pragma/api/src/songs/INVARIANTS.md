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
- A save from the site, of a new song or of a change, never names a sum the
  form computed. It names a duration only when the member typed or emptied one.
Held by: `site/src/routes/catalog/song-draft.core.test.ts` › never names a sum the form computed, in a new song or in a change
- A save of the song form names only what the member changed in it, with what
  the form showed of each, whatever reached the phone while it was open.
Held by: `site/src/routes/catalog/song-draft.core.test.ts` › names only the fields the member changed in the form, with what the form showed of each
- A member who types a duration, even the sum itself, sends it with the one
  they saw.
Held by: `site/src/routes/catalog/song-draft.core.test.ts` › names the duration a member typed with the one they saw, even when they type the sum itself
- A typed duration never replaces in silence one another member typed
  meanwhile. The later one is refused.
Held by: `songs.controller.test.ts` › refuses a duration typed over one another member typed, unseen
- A refused save sent again carries what the member typed the first time,
  whatever the tracks of the song sum to since.
Held by: `site/src/lib/queries/change-request-body.core.test.ts` › sends a change again with the duration it first sent, whatever the tracks sum to now
- A song holds 12 source tracks at most, and never one twice.
Held by: `songs.controller.test.ts` › refuses a save naming %s
- A source track can be the own track of another song, or one of its source
  tracks.
Held by: `songs.controller.test.ts` › takes a source track that is the own track of a song or a source track of another
- A save keeps Spotify's answer about each source track it keeps, even an
  answer written while the save waits.
Held by: `songs.controller.test.ts` › keeps a Spotify answer written while the save waits for the song
- Two members who change different parts of one list of source tracks both
  keep their change, an order and an addition included, whichever arrives first.
Held by: `songs.controller.test.ts` › keeps an order and an addition, the added track after the one it followed, $arriving
- A source track one member removed stays removed and one another member added
  stays added, whichever change arrives first.
Held by: `songs.controller.test.ts` › keeps a removed track removed and an added track added, $arriving
- When two members give one list of source tracks two different orders, the
  later one is refused and its author is told. The stored list stays as it is.
Held by: `songs.controller.test.ts` › refuses the later of two different orders, and leaves the stored list as it is
- A list of source tracks never replaces in silence one its author did not see,
  however short the time between the two saves.
Held by: `songs.controller.test.ts` › refuses the later order when it waited for the earlier one to be stored
- A merge of two changes never leaves a song with more than 12 source tracks.
  The later change is refused.
Held by: `songs.controller.test.ts` › refuses a merge that would hold more than twelve source tracks
- A merge never leaves source tracks beside an own track. The later of a member
  adding tracks and one swapping them for an own track is refused.
Held by: `songs.controller.test.ts` › refuses an own track beside the source tracks another member added meanwhile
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

- When two members type over one field of a song they both saw, the later one
  is refused and its author is told. The stored value stays as it is.
Held by: `songs.controller.test.ts` › refuses the later of two artists typed over one both members saw, $first then $second
- A field of a song never takes in silence a value typed by a member who did
  not see the stored one, however short the time between the two saves.
Held by: `songs.controller.test.ts` › refuses the later artist when it waited for the earlier one to be stored
- Two members who change two different fields of one song both keep their
  change, whichever arrives first.
Held by: `songs.controller.test.ts` › keeps two different fields of one song, $first then $second
- A change a member sends again names what their phone holds then, so it is
  refused in turn when a third member changed the same field since.
Held by: `test/two-members.test.ts` › refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that
- Deleting a song deletes its scores.
Held by: `songs.controller.test.ts` › cascades the mastery overrides on song delete
- Deleting a song takes it out of every setlist, and keeps the setlists.
Held by: `songs.controller.test.ts` › deletes the setlist entries naming a deleted song, and keeps the setlist
- Deleting a song keeps the composition it came from, and its sketch.
Held by: `songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
- When two members change the lineup, or the charts, of one song they both saw,
  the later one is refused and its author is told.
Held by: `songs.controller.test.ts` › refuses the later $field typed over the one both members saw, Ada first $isAdaFirst
- Two members who change the lineup and the charts of one song both keep their
  change, whichever arrives first.
Held by: `songs.controller.test.ts` › keeps the lineup one changed and the charts the other changed, lineup first $isLineupFirst
- The song page saves only the field a member typed, with what its form showed,
  when another member changed the song while the form was open.
Held by: `site/src/routes/catalog/SongEditPage.test.tsx` › names in a save only what the member typed, with what the form showed, though another member changed the song under it
