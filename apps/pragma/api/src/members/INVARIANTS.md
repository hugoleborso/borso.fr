# Invariants of pragma, in `api/src/members`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Member

- A member needs only a first name.

Held by: `members.schema.test.ts` › needs only a first name

- A first name of blank spaces is refused.

Held by: `members.schema.test.ts` › trims, and refuses a name that is only whitespace

- A member's colour can be any hex colour a browser accepts.

Held by: `members.schema.test.ts` › accepts the hex forms a browser accepts

- A member's colour that is not a hex colour is refused.

Held by: `members.controller.test.ts` › rejects hex colors that do not match the pattern

- A member added without a colour gets the next of the band's five colours,
  starting over after the fifth.

Held by: `member-palette.utils.test.ts` › wraps via modulo (5 -> 0)

- A member's colour is drawn exactly as they picked it, never a nearby
  palette colour, because it is who they are on every lineup.

Held by: `site/src/components/molecules/MemberChip.test.tsx` › paints the avatar in the colour the member picked, not a nearby palette swatch

- A member plays an instrument once at most.

Held by: `members.schema.test.ts` › is keyed by the pair, so a member cannot hold one instrument twice

- Giving a member instruments replaces the whole set.

Held by: `members.controller.test.ts` › assigns instruments to a member, reads them back, and clears the previous rows when the assignment is replaced

- Giving a member an unknown instrument is refused.

Held by: `members.controller.test.ts` › rejects an assignment that references an unknown instrument

- No link to a member outlives the member, even one deleted while their
  instruments are being given.

Held by: `members.controller.test.ts` › writes no instrument rows for a member deleted while the assignment was being checked

- No link to an instrument outlives the instrument, even one deleted while it
  is being given.

Held by: `members.controller.test.ts` › leaves no link to an instrument deleted while it was being assigned

- Giving instruments that collides with another write is tried again and
  lands once.

Held by: `members.controller.test.ts` › assigns the instruments once when the first commit loses a conflict on the claimed member

- Deleting a member removes them from every lineup, of a song and of a
  setlist entry.

Held by: `members.controller.test.ts` › scrubs the member from every song default lineup and setlist entry override on delete
