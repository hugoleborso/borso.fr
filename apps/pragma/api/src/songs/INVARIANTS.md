# Invariants of pragma, in `api/src/songs`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Chord chart

- A chart is one of three kinds, text, a PDF or an image.

Held by: `songs.controller.test.ts` › persists each of the three chord-chart variants with its instruments and label

- A chart carrying the field of another kind is refused.

Held by: `songs.schema.test.ts` › refuses a kind carrying the other kind field

- A song holds at most six charts, within a size budget.

Held by: `songs.controller.test.ts` › refuses a seventh chart and a list over the byte budget

- A chart names each instrument once at most.

Held by: `songs.schema.test.ts` › names each instrument once, and refuses an id that is not a UUID

- A blank chart label is stored as no label.

Held by: `domain/chart-label.core.test.ts` › stores a blank label as no label

- A song saved before it could hold several charts still shows its one chart,
  for every instrument. A list emptied on purpose stays empty.

Held by: `songs.controller.test.ts` › reads a row holding only the old chart as one chart for every instrument

- Chords pasted above lyrics are saved with each chord on the syllable it
  stood above.

Held by: `site/src/routes/catalog/chords-above-lyrics.core.test.ts` › places each chord on the syllable it stood above

- Guitar tab is kept as written, with the chord line above it. A chord is
  never spliced into a string.

Held by: `site/src/routes/catalog/chords-above-lyrics.core.test.ts` › fences the staves with the chord line above them, and never splices a chord into a string

## Energy

- An entry with no energy of its own shows the song's usual energy.

Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › falls back to the song energy when the entry stores none

- With no energy anywhere, the bar shows the midpoint.

Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › falls back to the midpoint when neither is set

- While no energy is stored, the bar is in muted colours, so it reads as not
  set.

Held by: `site/src/components/molecules/setlist-entry-energy.core.test.ts` › mutes the bars while nothing is stored

## Deezer track

- One Deezer track belongs to one song at most. A second song naming it is
  refused, and the refusal names the song that holds it.

Held by: `songs.controller.test.ts` › refuses a second song naming a Deezer track another song holds, and names the holder

- Two songs claiming one track at the same moment end with one holder and one
  refusal.

Held by: `songs.controller.test.ts` › answers one create and one refusal when two creates onto one Deezer track race and a commit loses a conflict

- The 30-second excerpt is fetched again at each play and never stored,
  because Deezer's address for it expires.

Held by: `songs.deezer.controller.test.ts` › resolves a fresh preview of the song track from Deezer at every read

- A song with no track has no excerpt to play, and Deezer is not asked.

Held by: `songs.deezer.controller.test.ts` › answers no preview without asking Deezer for a song that names no track

- A track Deezer holds no excerpt of has no excerpt to play.

Held by: `songs.deezer.controller.test.ts` › answers no preview for a track Deezer holds no excerpt of

- Deezer being down is told apart from a track with no excerpt.

Held by: `songs.deezer.controller.test.ts` › answers 503 when Deezer refuses, so the page can tell it from a track with no excerpt

- A song with no track offers a Deezer search instead, which is an ordinary
  case.

Held by: `site/src/lib/listen-links.utils.test.ts` › falls back to a search when the song names no track

## Spotify track

- Picking a new Deezer track clears the Spotify one, so a Spotify track never
  outlives the Deezer track it was found for.

Held by: `site/src/routes/catalog/song-draft.core.test.ts` › overwrites the metadata fields and leaves the rest of the draft alone

- A song with no Spotify track offers a Spotify search instead.

Held by: `site/src/lib/listen-links.utils.test.ts` › always offers Spotify, as a search for a song with no track id and no link

- A failed Spotify lookup leaves the song with no Spotify track, rather than
  failing the save.

Held by: `spotify.adapter.test.ts` › answers nothing when the parameter store refuses, rather than failing the write

## Deezer album

- A song with no Deezer album has no cover, which is an ordinary case.

Held by: `site/src/lib/cover-art.utils.test.ts` › has no address for a song that names no album

- A song with no cover shows the initials of its first two words instead.

Held by: `site/src/lib/cover-art.utils.test.ts` › takes the first letter of the first two words

## Song

- A song needs a title that is not blank.

Held by: `songs.schema.test.ts` › trims the title and refuses whitespace alone

- A song's status is a step of the rehearsal pipeline, and nothing else.

Held by: `songs.schema.test.ts` › accepts every status in the rehearsal pipeline and nothing else

- A song's lists are capped, so one song cannot carry an unbounded load.

Held by: `songs.schema.test.ts` › caps the lists so one song cannot carry an unbounded blob

- Deleting a song deletes its scores.

Held by: `songs.controller.test.ts` › cascades the mastery overrides on song delete

- Deleting a song keeps the composition it came from, and its sketch.

Held by: `songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
