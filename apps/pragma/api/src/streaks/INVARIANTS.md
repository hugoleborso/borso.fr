# Invariants of pragma, in `api/src/streaks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Presence

- Opening the app counts the day before the app answers, so the flame on Home
  already counts today.

Held by: `api/src/streaks/streaks.controller.test.ts` › counts today once the member opens the app, with one presence for the day
Held by: `api/src/streaks/streaks.controller.test.ts` › records the opening of the app from the signed-in member read

- A member counts once a day, however often they open the app.

Held by: `api/src/streaks/streaks.controller.test.ts` › counts today once the member opens the app, with one presence for the day
Held by: `api/src/streaks/streaks.schema.test.ts` › keys a presence on member and day, so a second opening the same day adds no row

- An assistant reading for a member does not count their day, because it is
  not the member opening the app.

Held by: `api/src/me/me-tools.controller.test.ts` › reads the flames in get_me, and an assistant read does not light the member’s day

- A member's presences are deleted with the member.

Held by: `api/src/streaks/streaks.controller.test.ts` › removes the presences of a deleted member

## Streak

- The reminder runs at 8 pm in Paris. A late retry after midnight sends
  nothing, because it would speak of the wrong day.

Held by: `cdk/test/stack.test.ts` › invokes the API at 20:00 Paris time with the streak-reminder job, dropping a retry older than an hour
Held by: `api/src/streaks/streak-reminder.core.test.ts` › refuses a retry after midnight, which belongs to the next day

- A member whose day has not counted gets one reminder that day at most, even
  when the reminder runs twice.

Held by: `api/src/streaks/streak-reminder.service.test.ts` › sends one push per open member and claims each group once when run twice
Held by: `api/src/streaks/streak-reminder.service.test.ts` › sends one push per open member when two runs fire at the same time

- A member whose day already counted, or who turned the reminder off, gets
  none.

Held by: `api/src/streaks/streak-reminder.core.test.ts` › sends nothing to a member whose day already counted
Held by: `api/src/streaks/streak-reminder.service.test.ts` › sends nothing to a member who turned the streak category off

- The reminder says what a missed day costs. With a joker left, tonight costs
  one. With none, the flame goes out at midnight.

Held by: `api/src/streaks/streak-reminder.core.test.ts` › warns a member whose open flame is above 2 days that tonight costs a joker
Held by: `api/src/streaks/streak-reminder.core.test.ts` › warns a member with no joker left that the flame goes out at midnight
