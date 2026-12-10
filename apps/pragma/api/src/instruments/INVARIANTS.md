# Invariants of pragma, in `api/src/instruments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Instrument

- Instruments are listed in the band's chosen order, never by name alone.

Held by: `instruments.controller.test.ts` › orders the list by family rather than by name, which is what the column reads

- Two instruments at one position in the order are listed by name.

Held by: `instrument-players.core.test.ts` › breaks a tie on the name, so two instruments at one position still settle

- A new instrument joins the order where its family sits, not at the head.

Held by: `domain/instrument.core.test.ts` › puts a new instrument where its family sits rather than at the head

- An instrument saved before it had a family takes it from the older
  harmonic flag.

Held by: `domain/instrument.core.test.ts` › falls back to the boolean when the column was never written

- An instrument saved before it had an icon shows the generic icon.

Held by: `domain/instrument.core.test.ts` › falls back to the generic glyph when the column was never written

- Deleting an instrument removes it from every chart and deletes no chart.

Held by: `instruments.controller.test.ts` › drops a deleted instrument from every song chart, and keeps the chart

- Deleting an instrument removes it from every song lineup and every lineup
  a setlist entry overrides.

Held by: `instruments.controller.test.ts` › takes a deleted instrument out of every song lineup and entry override that held it

- Deleting an instrument removes it from every member who played it.

Held by: `api/src/members/members.controller.test.ts` › removes the links of a deleted instrument from every member who played it

- A reorder that leaves out an instrument or names an unknown one is refused.

Held by: `instruments.controller.test.ts` › refuses a reorder that does not name every instrument, with 409

- A reorder naming an instrument deleted at that moment is refused, and
  nothing moves.

Held by: `instruments.controller.test.ts` › refuses a reorder naming an instrument deleted while it was being written, and moves nothing

- A reorder that loses a conflict when it saves runs again and applies once.

Held by: `instruments.controller.test.ts` › reorders once when the first commit loses a conflict on the claimed instruments
