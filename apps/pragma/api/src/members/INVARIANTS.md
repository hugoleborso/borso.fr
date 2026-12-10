# Invariants of pragma, in `api/src/members`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Member

- A member needs only a first name, and a name of blank spaces is refused.

Held by: `api/src/members/members.schema.test.ts` › needs only a first name
Held by: `api/src/members/members.schema.test.ts` › trims, and refuses a name that is only whitespace

- A member's colour is a hex colour a browser accepts. Anything else is
  refused.

Held by: `api/src/members/members.controller.test.ts` › rejects hex colors that do not match the pattern
Held by: `api/src/members/members.schema.test.ts` › accepts the hex forms a browser accepts

- A member added without a colour gets the next of the band's five colours,
  starting over after the fifth.

Held by: `api/src/members/member-palette.utils.test.ts` › wraps via modulo (5 -> 0)

- A member's colour is drawn exactly as they picked it, never a nearby
  palette colour, because it is who they are on every lineup.

Held by: `site/src/components/molecules/MemberChip.test.tsx` › paints the avatar in the colour the member picked, not a nearby palette swatch

- A member plays an instrument once at most.

Held by: `api/src/members/members.schema.test.ts` › is keyed by the pair, so a member cannot hold one instrument twice

- Giving a member instruments replaces the whole set. It is refused when any
  instrument is unknown.

Held by: `api/src/members/members.controller.test.ts` › assigns instruments to a member, reads them back, and clears the previous rows when the assignment is replaced
Held by: `api/src/members/members.controller.test.ts` › rejects an assignment that references an unknown instrument

- No link between a member and an instrument outlives either, even when one
  is deleted while the instruments are being given.

Held by: `api/src/members/members.controller.test.ts` › writes no instrument rows for a member deleted while the assignment was being checked
Held by: `api/src/members/members.controller.test.ts` › leaves no link to an instrument deleted while it was being assigned
Held by: `api/src/members/members.controller.test.ts` › removes the links of a deleted instrument from every member who played it

- Giving instruments that collides with another write is tried again and
  lands once.

Held by: `api/src/members/members.controller.test.ts` › assigns the instruments once when the first commit loses a conflict on the claimed member

- Deleting a member removes them from every lineup, of a song and of a
  setlist entry.

Held by: `api/src/members/members.controller.test.ts` › scrubs the member from every song default lineup and setlist entry override on delete
