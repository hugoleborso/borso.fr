# Invariants of pragma, in `api/src/streaks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Presence

- A member counts once a day, however often they open the app.
Held by: `streaks.controller.test.ts` › counts today once the member opens the app, with one presence for the day
- An assistant reading for a member does not count their day, because it is
  not the member opening the app.
Held by: `api/src/me/me-tools.controller.test.ts` › reads the flames in get_me, and an assistant read does not light the member’s day
- A member's presences are deleted with the member.
Held by: `streaks.controller.test.ts` › removes the presences of a deleted member
