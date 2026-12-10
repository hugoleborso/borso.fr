# Invariants of pragma, in `api/src/inspirations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Inspiration

- An inspiration points at a YouTube video, from a watch, short or youtu.be
  link, never a playlist or a channel.

Held by: `domain/inspiration.core.test.ts` › reads the id from watch, youtu.be and shorts links and refuses a playlist or a channel
Held by: `api/src/inspirations/inspirations.controller.test.ts` › refuses an id that is not a YouTube video, an end at the start and a passage of 601 s

- A passage ends after it starts and lasts ten minutes at most, on a create
  and on an edit alike.

Held by: `api/src/inspirations/inspirations.controller.test.ts` › refuses an id that is not a YouTube video, an end at the start and a passage of 601 s
Held by: `api/src/inspirations/inspirations.controller.test.ts` › refuses an edit whose passage the create would refuse
Held by: `domain/inspiration.core.test.ts` › accepts a passage that ends after it starts and lasts at most ten minutes

- A create sent twice keeps one inspiration, and the library lists the newest
  first.

Held by: `api/src/inspirations/inspirations.controller.test.ts` › answers the same inspiration when a create is retried with the same id
Held by: `api/src/inspirations/inspirations.controller.test.ts` › adds an inspiration named after its author and lists the library newest first

- Every field can be edited, the passage included. A clip already placed from
  it keeps its place.

Held by: `api/src/inspirations/inspirations.controller.test.ts` › edits every field of an inspiration, and a clip placed from it keeps its offset

- An edit of an inspiration another member deleted meanwhile is refused.

Held by: `api/src/inspirations/inspirations.controller.test.ts` › refuses to edit an inspiration another member deleted meanwhile

- An inspiration a sketch uses cannot be deleted, and the refusal names the
  sketches. A sketch with two clips of it counts once.

Held by: `api/src/inspirations/inspirations.controller.test.ts` › refuses to delete an inspiration a sketch uses and names that sketch
Held by: `api/src/inspirations/inspirations.controller.test.ts` › counts the sketches using an inspiration, two clips of one sketch as one

- Deleting its author keeps the inspiration.

Held by: `api/src/members/members.controller.test.ts` › keeps the inspirations of a deleted member with no author
