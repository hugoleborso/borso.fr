# Invariants of pragma, in `api/src/instruments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Instrument

- Instruments are listed in the band's chosen order, then by name, never by
  name alone, because the order shows an instrument changing hands.

Held by: `instrument-players.core.test.ts` › breaks a tie on the name, so two instruments at one position still settle

- A new instrument joins the order where its family sits, not at the head.

Held by: `domain/instrument.core.test.ts` › puts a new instrument where its family sits rather than at the head

- An instrument saved before it had a family or an icon takes its family from
  the older harmonic flag and shows the generic icon.

Held by: `domain/instrument.core.test.ts` › falls back to the generic glyph when the column was never written

- Deleting an instrument removes it from every chart, song lineup and member
  who played it, and deletes no chart.

Held by: `instruments.controller.test.ts` › drops a deleted instrument from every song chart, and keeps the chart

- A reorder names every instrument once, or it is refused and nothing moves,
  also when one is deleted at that moment.

Held by: `instruments.controller.test.ts` › refuses a reorder naming an instrument deleted while it was being written, and moves nothing

- A reorder that loses a conflict when it saves runs again and applies once.

Held by: `instruments.controller.test.ts` › reorders once when the first commit loses a conflict on the claimed instruments
