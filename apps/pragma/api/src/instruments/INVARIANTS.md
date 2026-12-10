# Invariants of pragma, in `api/src/instruments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Instrument

- Instruments are listed in the band's chosen order, then by name, never by
  name alone, because the order shows an instrument changing hands.

Held by: `api/src/instruments/instruments.controller.test.ts` › orders the list by family rather than by name, which is what the column reads
Held by: `api/src/instruments/instrument-players.core.test.ts` › breaks a tie on the name, so two instruments at one position still settle

- A new instrument joins the order where its family sits, not at the head.

Held by: `domain/instrument.core.test.ts` › puts a new instrument where its family sits rather than at the head

- An instrument saved before it had a family or an icon takes its family from
  the older harmonic flag and shows the generic icon.

Held by: `domain/instrument.core.test.ts` › falls back to the boolean when the column was never written
Held by: `domain/instrument.core.test.ts` › falls back to the generic glyph when the column was never written

- Deleting an instrument removes it from every chart, song lineup and member
  who played it, and deletes no chart.

Held by: `api/src/instruments/instruments.controller.test.ts` › drops a deleted instrument from every song chart, and keeps the chart
Held by: `api/src/instruments/instruments.controller.test.ts` › takes a deleted instrument out of every song lineup and entry override that held it
Held by: `api/src/members/members.controller.test.ts` › removes the links of a deleted instrument from every member who played it

- A reorder names every instrument once, or it is refused and nothing moves,
  also when one is deleted at that moment.

Held by: `api/src/instruments/instruments.controller.test.ts` › refuses a reorder that does not name every instrument, with 409
Held by: `api/src/instruments/instruments.controller.test.ts` › refuses a reorder naming an instrument deleted while it was being written, and moves nothing

- A reorder that loses a conflict when it saves runs again and applies once.

Held by: `api/src/instruments/instruments.controller.test.ts` › reorders once when the first commit loses a conflict on the claimed instruments
