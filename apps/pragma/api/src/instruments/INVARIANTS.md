# Invariants of pragma, in `api/src/instruments`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Instrument

- Deleting an instrument removes it from every chart and deletes no chart.
Held by: `instruments.controller.test.ts` › drops a deleted instrument from every song chart, and keeps the chart
- Deleting an instrument removes it from every song lineup and every lineup
  a setlist entry overrides.
Held by: `instruments.controller.test.ts` › takes a deleted instrument out of every song lineup and entry override that held it
- Deleting an instrument removes it from every member who played it.
Held by: `api/src/members/members.controller.test.ts` › removes the links of a deleted instrument from every member who played it
- A reorder naming an instrument deleted at that moment is refused, and
  nothing moves.
Held by: `instruments.controller.test.ts` › refuses a reorder naming an instrument deleted while it was being written, and moves nothing
- An instrument created while a reorder is saved keeps its position, and the
  reorder, which missed it, moves nothing.
Held by: `instruments.controller.test.ts` › moves nothing when an instrument is created while a reorder waits, and the new one keeps its position
