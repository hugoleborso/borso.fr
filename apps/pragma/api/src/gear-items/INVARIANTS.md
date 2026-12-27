# Invariants of pragma, in `api/src/gear-items`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Gear item

- Gear belongs to a concert. A practice, or a session that does not exist,
  has no gear list.
Held by: `gear-items.controller.test.ts` › answers not-a-concert for a practice and for an unknown session
- An item is held by a member exactly when its status says the band has it.
  Otherwise it is held by the venue or by nobody.
Held by: `gear-items.controller.test.ts` › refuses have without a member, a member on to_find, and a status without its member
- Deleting a member puts every item they held back to find.
Held by: `gear-items.controller.test.ts` › puts an item back to find when its member is deleted
- An item written while its member is deleted is never left held by them.
Held by: `gear-items.controller.test.ts` › never leaves an item held by a member deleted while it was written
- Deleting a concert deletes its gear.
Held by: `gear-items.controller.test.ts` › deletes the gear of a concert with the concert
- An item added while its concert is deleted is not kept.
Held by: `gear-items.controller.test.ts` › leaves no gear of a concert deleted while an item was being added
- Gear is copied only into a concert with none, once even when two copies run
  together.
Held by: `gear-items.controller.test.ts` › copies once when two copies into one empty concert run at the same time
- Taking an item and marking it installed are two writes, and neither undoes
  the other.
Held by: `gear-items.controller.test.ts` › keeps both changes when one member takes an item and another installs it
- A fixed stage object is never copied, and never counted as gear to copy.
Held by: `gear-items.controller.test.ts` › copies what the band brings, and leaves the fixed objects of the venue behind
- A copied item keeps its model, and starts off the stage and not installed.
Held by: `gear-items.controller.test.ts` › copies the model of an item, and neither its place on the stage nor its installed mark
- When two members type over one field of one gear item they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one gear item both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
