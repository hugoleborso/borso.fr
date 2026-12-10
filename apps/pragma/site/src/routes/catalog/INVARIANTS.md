# Invariants of pragma, in `site/src/routes/catalog`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Opening chart

- A song opens on the first chart for an instrument the member holds.

Held by: `opening-chart.core.test.ts` › opens on the first matching chart in order

- A chart for an instrument the member holds comes before a chart for
  everyone.

Held by: `opening-chart.core.test.ts` › ranks a chart naming the instrument above a chart for every instrument

- When no chart is for an instrument the member holds, the song opens on the
  first chart for everyone.

Held by: `opening-chart.core.test.ts` › opens on the first chart for every instrument when no chart names the member

- When no chart is for the member's instruments nor for everyone, the song
  opens on its first chart.

Held by: `opening-chart.core.test.ts` › opens on the first chart when none matches and none is for every instrument

- Until the member is known, the first chart shows.

Held by: `opening-chart.core.test.ts` › opens on the first chart while the member is not known yet

- A chart the member picks holds for that song only. The next song of a
  setlist opens on its own opening chart.

Held by: `site/src/routes/setlists/SetlistScenePage.test.tsx` › opens the next entry on its own opening chart after a pill was tapped

- A chart is named by its one instrument, or Chords when it is a shared chord
  chart, with a rank when a name repeats.

Held by: `chart-title.utils.test.ts` › numbers a repeated title from its second chart on

- A shared chart that is a file is named Ensemble.

Held by: `chart-title.utils.test.ts` › reads Ensemble for a file chart shared by several instruments or all

## Scene view

- Transposing up stops one semitone short of an octave, since a full octave
  changes nothing.

Held by: `scene-view.core.test.ts` › stops one step short of the octave going up

- Transposing down stops one semitone short of an octave too.

Held by: `scene-view.core.test.ts` › stops one step short of the octave going down

- The text size never drops below a readable floor.

Held by: `scene-view.core.test.ts` › clamps below the floor

- The text size never grows above a ceiling.

Held by: `scene-view.core.test.ts` › clamps above the ceiling

- The device remembers the zoom, the scroll speed and each song's
  transposition, so a scene reopens as the musician left it.

Held by: `SongScenePage.test.tsx` › opens again with the transposition, the zoom and the scroll speed the musician left

- A remembered value that is not a whole number falls back to the default.

Held by: `scene-view.core.test.ts` › falls back on text that is not a whole number

- While a scene is open, the phone's status bar matches the stage, and gets
  its colour back when the scene closes.

Held by: `SongScenePage.test.tsx` › paints the status bar like the stage while open and gives it back on leaving

- A tab never wraps. It shrinks to fit its widest line, never above the
  chosen size nor below the floor.

Held by: `scene-view.core.test.ts` › fits the widest tab line to the width, never above the chosen size nor below the floor

- Transposing a chart transposes its tabs too.

Held by: `tab-transpose.core.test.ts` › transposes the chords, the key and the tab block together

- A tab drawn with single dashes is transposed too.

Held by: `tab-transpose.core.test.ts` › transposes a tab written with single dashes inside a tab block

- In a tab, only fret numbers move. String names, bar lines and playing marks
  stay as written.

Held by: `tab-transpose.core.test.ts` › shifts the numbers around every technique and keeps the string names and bar lines

- A repeat count after a tab's last bar line stays as written.

Held by: `tab-transpose.core.test.ts` › keeps a repeat count after the last bar line as written

- A fret that would fall below the open string moves up an octave.

Held by: `tab-transpose.core.test.ts` › moves a fret that would fall below the open string up an octave

- When a fret gains a digit, every string is padded so each note keeps its
  column.

Held by: `tab-transpose.core.test.ts` › pads every string where a fret gains a digit, so each note keeps its column

- When a fret loses a digit, every string is trimmed so each note keeps its
  column.

Held by: `tab-transpose.core.test.ts` › trims the filler on every string where a fret loses a digit

- The chord line right above a tab moves with its columns.

Held by: `tab-transpose.core.test.ts` › keeps the chord line above the staves column for column
