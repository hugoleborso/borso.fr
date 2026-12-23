# Invariants of archipel, in `api/src/groups`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Group

- A player is a member of a group once, because the group and the player
  form the primary key.
Held by: `groups.schema.test.ts` › keys a membership on its group and player, so a player joins a group once

- A group, its leaderboard and its games are shown to its members only.
Held by: `groups.controller.test.ts` › shows a group, its leaderboard and its games to its members only

- A reader without a session belongs to no group, so the list of groups answers none to them.
Held by: `groups.controller.test.ts` › answers no group to a reader without a session, who belongs to none

- Every other group route needs a session.
Held by: `groups.controller.test.ts` › refuses every other group route to a reader without a session

- The statistics of a finished table offer to make its group only to someone who sat at it,
  and to open its group only to a member, so no screen offers a group action the group
  routes would refuse.
Held by: `groups.controller.test.ts` › offers a group in the statistics only to a reader the group routes accept

- A group made from a table keeps its human seats as members, guests included, and only
  someone who sat at that finished table can make it.
Held by: `groups.controller.test.ts` › refuses a group made from a table the creator did not sit at, still playing or unknown

- A table keeps one group, and a finished game names it in its answer, its statistics and a
  message to every open phone, so no screen offers a second group for that table.
Held by: `groups.controller.test.ts` › names the group of a finished game in the game and its statistics, so no screen offers a second one

- A group game reaches every member without a link, and its rematch stays in the group.
Held by: `groups.controller.test.ts` › keeps the rematch of a group game in the group

## Leaderboard

- The leaderboard counts finished games only, ranked by wins and then points.
Held by: `leaderboard.core.test.ts` › ranks the members by wins, then points, from the finished games only
