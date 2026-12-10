# Invariants of pragma, in `site/src/components/molecules`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Lineup slot

- A song draws one slot per instrument held, so two singers draw two
  microphones.

Held by: `lineup-slots.core.test.ts` › draws a slot per holder when two members share one instrument, in member order

- An instrument nobody holds on that song draws nothing.

Held by: `lineup-slots.core.test.ts` › leaves out every instrument nobody holds on this song

- Slots follow the band's chosen instrument order, never the alphabet.

Held by: `lineup-slots.core.test.ts` › draws one slot per instrument held, ordered by the stored position, never by name

- Slots that do not fit the width are counted, and the count's tooltip names
  the instruments left out.

Held by: `lineup-slots.core.test.ts` › counts the slots the width dropped and names them for the tooltip
