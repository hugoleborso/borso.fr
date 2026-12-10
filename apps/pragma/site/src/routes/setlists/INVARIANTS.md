# Invariants of pragma, in `site/src/routes/setlists`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Order screen

- Each song's bar shows its energy for this setlist, else the song's own,
  else a default level drawn muted.

Held by: `site/src/components/molecules/energy-curve.utils.test.ts` › reads the entry energy first, then the song energy, then the default level unstored

- While a row is lifted, the curve shows the order the drop would give.

Held by: `site/src/components/molecules/energy-curve.utils.test.ts` › moves the lifted row to the place of the row it is over, downwards and upwards

- Ordering a practice's songs never reorders a concert's setlist. The songs
  are first copied into a setlist only that practice carries.

Held by: `site/src/routes/sessions/SessionDetailPage.test.tsx` › copies the songs of a concert setlist into its own before ordering, keeping the concert setlist untouched
