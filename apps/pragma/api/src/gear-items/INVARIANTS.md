# Invariants of pragma, in `api/src/gear-items`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Gear item

- Gear belongs to a concert. A practice, or a session that does not exist,
  has no gear list.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › answers not-a-concert for a practice and for an unknown session

- An item is held by a member exactly when its status says the band has it.
  Otherwise it is held by the venue or by nobody.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › refuses have without a member, a member on to_find, and a status without its member
Held by: `domain/gear-status.core.test.ts` › holds a member only when the status is have

- Deleting a member puts every item they held back to find, even one written
  at that moment.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › puts an item back to find when its member is deleted
Held by: `api/src/gear-items/gear-items.controller.test.ts` › never leaves an item held by a member deleted while it was written
Held by: `domain/gear-status.core.test.ts` › puts an item back to find when the member holding it is gone

- An item is changed or deleted only through its own concert.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › answers not-found for an item of another concert or an unknown id

- Deleting a concert deletes its gear, even an item added at that moment.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › deletes the gear of a concert with the concert
Held by: `api/src/gear-items/gear-items.controller.test.ts` › leaves no gear of a concert deleted while an item was being added

- A create sent twice, even at the same moment, keeps one item. A create
  reusing the id of another concert's item is refused.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › lands a retried create on the same row
Held by: `api/src/gear-items/gear-items.controller.test.ts` › lands two simultaneous creates with one id on one row
Held by: `api/src/gear-items/gear-items.controller.test.ts` › refuses a create whose id already names an item of another concert

- Copying gear takes it from the latest earlier concert that holds some, and
  only into a concert with none, once even when two copies run together.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › copies labels, statuses and holders from the latest earlier concert holding items
Held by: `api/src/gear-items/gear-items.controller.test.ts` › refuses a copy into a concert that holds items
Held by: `api/src/gear-items/gear-items.controller.test.ts` › copies once when two copies into one empty concert run at the same time
Held by: `domain/gear-status.core.test.ts` › picks the latest concert dated before the target that holds items

- The list keeps the order the items were added in.

Held by: `api/src/gear-items/gear-items.controller.test.ts` › creates, lists in the order added, updates and deletes an item
