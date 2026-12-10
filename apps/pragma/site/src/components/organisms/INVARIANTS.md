# Invariants of pragma, in `site/src/components/organisms`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Lineup grid

- A member who plays nowhere in the setlist gets no column.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › keeps a column only for the members who play in the setlist, in the order given

- A cell counts as a change when its member plays and holds other hand
  instruments than in the song before.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › marks a played cell whose hand instruments differ from the entry before, and only that

- Voice is never a change, because every member has a microphone in front of
  them. Adding or dropping a vocal part leaves the run unbroken.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › ignores a Chœurs added then dropped, so the lane stays one run and the rows are compact
Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › joins a member who only sings, from Chœurs to Chant

- Putting a hand instrument down to only sing is a change. Coming back from a
  sit-out on voice alone is not.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › counts putting a hand instrument down to only sing as a change
Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › breaks a run where the member sits out, and a voice-only return is no change

- A cell where the member sits out is empty and breaks the run.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › breaks a run where the member sits out, and a voice-only return is no change
Held by: `site/src/components/organisms/SetlistLineupGrid.test.tsx` › leaves a sit-out cell empty and still names it

- A changed cell shows only the new instruments, and its label tells a screen
  reader what the member held before.

Held by: `site/src/components/organisms/SetlistLineupGrid.test.tsx` › fills a changed cell in full with only its new glyphs, and names what came before in its label

- A cell that continues the run above is a pale tint of the member's colour,
  joined to it, so the run reads as one bar.

Held by: `site/src/components/organisms/SetlistLineupGrid.test.tsx` › tints a cell that joins the run above, pulled up over the row gap, with faint glyphs

- A row with changes shows how many. A row with none stays compact.

Held by: `site/src/components/organisms/SetlistLineupGrid.test.tsx` › badges a row with its change count and keeps a row with none compact and bare

- The first row has nothing before it, so it shows no change and no count.

Held by: `site/src/components/organisms/lineup-grid.core.test.ts` › starts the first row with full cells and no change, no badge and no compaction

## Opening screen

- A warm open shows the cached screen at once, with no opening screen.

Held by: `site/src/components/organisms/RequireSession.test.tsx` › renders a cached screen at once, with no opening screen

- The page loads hidden beneath the opening screen, so the sign-in check and
  the page's reads leave in one request.

Held by: `site/src/components/organisms/RequireSession.test.tsx` › mounts the route inert beneath the opening screen, so the probe and its read leave in one batch

- The opening screen ends as soon as one piece of band data has arrived.

Held by: `site/src/components/organisms/session-gate.core.test.ts` › ends the wait as soon as one band query holds data

- An offline first open shows a failure instead of waiting forever.

Held by: `site/src/components/organisms/session-gate.core.test.ts` › counts a read paused offline as failed, so an offline cold open never waits forever

- When the first reads fail, it shows the failure and a retry that sends every
  read again in one request.

Held by: `site/src/components/organisms/RequireSession.test.tsx` › shows the failure when the first batch fails, and retries every read in one batch
