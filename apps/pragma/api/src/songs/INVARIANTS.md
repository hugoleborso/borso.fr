# Invariants of pragma, in `api/src/songs`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Chord chart

- A chart is exactly one of three kinds, text, a PDF or an image. A chart
  carrying the field of another kind is refused.

Held by: `api/src/songs/songs.controller.test.ts` › persists each of the three chord-chart variants with its instruments and label
Held by: `api/src/songs/songs.schema.test.ts` › refuses a kind carrying the other kind field

- A song holds at most six charts, within a size budget.

Held by: `api/src/songs/songs.controller.test.ts` › refuses a seventh chart and a list over the byte budget

- A chart names each instrument once at most. A blank label is stored as no
  label.

Held by: `api/src/songs/songs.schema.test.ts` › names each instrument once, and refuses an id that is not a UUID
Held by: `domain/chart-label.core.test.ts` › stores a blank label as no label

- A song saved before it could hold several charts still shows its one chart,
  for every instrument. A list emptied on purpose stays empty.

Held by: `api/src/songs/songs.controller.test.ts` › reads a row holding only the old chart as one chart for every instrument
Held by: `api/src/songs/song-charts.core.test.ts` › lifts the old chart when the list was never written
Held by: `api/src/songs/song-charts.core.test.ts` › keeps an empty list rather than falling back

- Chords pasted above lyrics are saved with each chord on the syllable it
  stood above.

Held by: `site/src/routes/catalog/chords-above-lyrics.core.test.ts` › places each chord on the syllable it stood above

- Guitar tab is kept as written, with the chord line above it. A chord is
  never spliced into a string.

Held by: `site/src/routes/catalog/chords-above-lyrics.core.test.ts` › fences the staves with the chord line above them, and never splices a chord into a string

## Energy

- An entry with no energy of its own shows the song's usual energy.

Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › falls back to the song energy when the entry stores none

- With no energy anywhere, the bar shows the midpoint in muted colours, so it
  reads as not set.

Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › falls back to the midpoint when neither is set
Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › mutes the bars while nothing is stored

## Deezer track

- One Deezer track belongs to one song at most. A second song naming it is
  refused, and the refusal names the song that holds it.

Held by: `api/src/songs/songs.controller.test.ts` › refuses a second song naming a Deezer track another song holds, and names the holder
Held by: `api/src/songs/songs.controller.test.ts` › refuses moving a song onto a Deezer track another song holds, and lets a song keep its own

- Two songs claiming one track at the same moment end with one holder and one
  refusal.

Held by: `api/src/songs/songs.controller.test.ts` › answers one create and one refusal when two creates onto one Deezer track race and a commit loses a conflict
Held by: `api/src/songs/songs.controller.test.ts` › answers one edit and one refusal when two edits onto one Deezer track race and a commit loses a conflict

- The 30-second excerpt is fetched again at each play and never stored,
  because Deezer's address for it expires.

Held by: `api/src/songs/songs.deezer.controller.test.ts` › resolves a fresh preview of the song track from Deezer at every read

- A song with no track, or a track with no excerpt, has no excerpt to play.
  Deezer being down is told apart from that.

Held by: `api/src/songs/songs.deezer.controller.test.ts` › answers no preview without asking Deezer for a song that names no track
Held by: `api/src/songs/songs.deezer.controller.test.ts` › answers no preview for a track Deezer holds no excerpt of
Held by: `api/src/songs/songs.deezer.controller.test.ts` › answers 503 when Deezer refuses, so the page can tell it from a track with no excerpt

- A song with no track offers a Deezer search instead, which is an ordinary
  case.

Held by: `site/src/lib/listen-links.utils.test.ts` › falls back to a search when the song names no track

## Spotify track

- Picking a new Deezer track clears the Spotify one, so a Spotify track never
  outlives the Deezer track it was found for.

Held by: `site/src/routes/catalog/song-draft.core.test.ts` › overwrites the metadata fields and leaves the rest of the draft alone

- A song with no Spotify track offers a Spotify search instead.

Held by: `site/src/lib/listen-links.utils.test.ts` › falls back to a search for a song Spotify never resolved
Held by: `site/src/lib/listen-links.utils.test.ts` › always offers Spotify, as a search for a song with no track id and no link

- A failed Spotify lookup leaves the song with no Spotify track, rather than
  failing the save.

Held by: `api/src/songs/spotify.adapter.test.ts` › answers nothing when the parameter store refuses, rather than failing the write
Held by: `api/src/songs/spotify.adapter.test.ts` › answers nothing when the network itself fails

## Deezer album

- A song with no Deezer album has no cover and shows its initials instead,
  which is an ordinary case.

Held by: `site/src/lib/cover-art.utils.test.ts` › has no address for a song that names no album
Held by: `site/src/lib/cover-art.utils.test.ts` › takes the first letter of the first two words

## Song

- A song needs a title that is not blank, and a status.

Held by: `api/src/songs/songs.schema.test.ts` › needs a title and a status, and fills every other field in
Held by: `api/src/songs/songs.schema.test.ts` › trims the title and refuses whitespace alone

- A song's status is a step of the rehearsal pipeline, and nothing else.

Held by: `api/src/songs/songs.schema.test.ts` › accepts every status in the rehearsal pipeline and nothing else

- A song's lists are capped, so one song cannot carry an unbounded load.

Held by: `api/src/songs/songs.schema.test.ts` › caps the lists so one song cannot carry an unbounded blob

- Deleting a song deletes its scores, its score history, its votes and its
  takes with their comments and audio.

Held by: `api/src/songs/songs.controller.test.ts` › cascades the mastery overrides on song delete
Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the song
Held by: `api/src/setlists/voting.controller.test.ts` › deletes the votes of a song with the song
Held by: `api/src/takes/takes.controller.test.ts` › deleting the song deletes its takes, their comments and their audio

- Deleting a song keeps the composition it came from, and its sketch.

Held by: `api/src/songs/songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
