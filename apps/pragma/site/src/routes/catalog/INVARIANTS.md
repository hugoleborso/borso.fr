# Invariants of pragma, in `site/src/routes/catalog`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Opening chart

- A song opens on the first chart for an instrument the member holds, else on
  the first chart for everyone, else on its first chart.

Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › opens on a chart naming an instrument the member holds
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › ranks a chart naming the instrument above a chart for every instrument
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › opens on the first matching chart in order
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › matches either instrument of a member holding two
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › opens on the first chart for every instrument when no chart names the member
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › opens on the first chart when none matches and none is for every instrument
Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › answers no chart for an empty list

- Until the member is known, the first chart shows.

Held by: `site/src/routes/catalog/opening-chart.core.test.ts` › opens on the first chart while the member is not known yet

- A chart the member picks holds for that song only. The next song of a
  setlist opens on its own opening chart.

Held by: `site/src/routes/setlists/SetlistScenePage.test.tsx` › opens the next entry on its own opening chart after a pill was tapped

- A chart is named by the one instrument it is for. A shared chart reads
  Chords when it is a chord chart, else Ensemble. A repeated name gets a rank.

Held by: `site/src/routes/catalog/chart-title.utils.test.ts` › names a chart for one instrument after that instrument
Held by: `site/src/routes/catalog/chart-title.utils.test.ts` › reads Accords for a ChordPro chart for every instrument
Held by: `site/src/routes/catalog/chart-title.utils.test.ts` › reads Ensemble for a file chart shared by several instruments or all
Held by: `site/src/routes/catalog/chart-title.utils.test.ts` › numbers a repeated title from its second chart on

## Scene view

- Transposition stops one semitone short of an octave either way, since a
  full octave changes nothing.

Held by: `site/src/routes/catalog/scene-view.core.test.ts` › stops one step short of the octave going up
Held by: `site/src/routes/catalog/scene-view.core.test.ts` › stops one step short of the octave going down

- The text size stays between a readable floor and ceiling.

Held by: `site/src/routes/catalog/scene-view.core.test.ts` › clamps below the floor
Held by: `site/src/routes/catalog/scene-view.core.test.ts` › clamps above the ceiling

- The device remembers the zoom, the scroll speed and each song's
  transposition, so a scene reopens as the musician left it.

Held by: `site/src/routes/catalog/SongScenePage.test.tsx` › opens again with the transposition, the zoom and the scroll speed the musician left

- A remembered value that is not a whole number falls back to the default.

Held by: `site/src/routes/catalog/scene-view.core.test.ts` › falls back on text that is not a whole number

- While a scene is open, the phone's status bar matches the stage, and gets
  its colour back when the scene closes.

Held by: `site/src/routes/catalog/SongScenePage.test.tsx` › paints the status bar like the stage while open and gives it back on leaving

- A tab never wraps. It shrinks to fit its widest line, never above the
  chosen size nor below the floor.

Held by: `site/src/routes/catalog/scene-view.core.test.ts` › fits the widest tab line to the width, never above the chosen size nor below the floor

- Transposing a chart transposes its tabs too, including a tab drawn with
  single dashes.

Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › transposes the chords, the key and the tab block together
Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › transposes a tab written with single dashes inside a tab block

- In a tab, only fret numbers move. String names, bar lines, playing marks
  and repeat counts stay as written.

Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › shifts the numbers around every technique and keeps the string names and bar lines
Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › keeps a repeat count after the last bar line as written

- A fret that would fall below the open string moves up an octave.

Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › moves a fret that would fall below the open string up an octave

- When a fret gains or loses a digit, every string is padded or trimmed so
  each note keeps its column.

Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › pads every string where a fret gains a digit, so each note keeps its column
Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › trims the filler on every string where a fret loses a digit

- The chord line right above a tab moves with its columns.

Held by: `site/src/routes/catalog/tab-transpose.core.test.ts` › keeps the chord line above the staves column for column
