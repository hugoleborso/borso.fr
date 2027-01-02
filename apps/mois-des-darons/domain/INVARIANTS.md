# Invariants of mois-des-darons, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Competition

- The month opens and ends at midnight in Paris, whatever the time zone of the
  phone or of the server.
Held by: `competition-phase.core.test.ts` › starts running at the Paris midnight of 1 January 2027

## Task

- A task is worth the mean of the points the admins voted, rounded half up, and
  a single refusal does not enter it.
Held by: `task-status.core.test.ts` › leaves a single refusal out of the mean
- A second refusal discards a task at once, whatever the points voted.
Held by: `task-status.core.test.ts` › discards the task at the second refusal, without waiting for the 24 hours
- A vote that got its first points in 2026 closes at the start of the month, so
  everyone can vote until then and the tasks are ready on the first day.
Held by: `task-status.core.test.ts` › keeps a vote started in 2026, at %s, open until the Paris midnight of 1 January
- From 1 January a vote closes 24 hours after the first points, even when every admin has voted,
  so an admin can still change their mind.
Held by: `task-status.core.test.ts` › keeps the vote open until 24 hours after the first points, then adopts the task
- Until someone gives points, a vote has no closing time. A lone refusal does not
  start one.
Held by: `task-status.core.test.ts` › keeps the vote open without a closing time until someone gives points

## Limit

- A week is a Paris calendar one that starts on Monday, not the seven days
  after a success.
Held by: `task-limit.core.test.ts` › opens a new weekly period on Monday at the Paris midnight
- Of two limits two admins pick over the same one, the later is refused and the
  first stays.
Held by: `api/src/tasks/votes.controller.test.ts` › refuses the later of two limits picked over the same one, and keeps the first

## Component

- Any set of components that takes 8 cells or fewer fits the grid of a phone and
  the grid of a desktop, so counting the cells is the whole rule.
Held by: `board-layout.core.test.ts` › is enough to know that a board fits both grids, the largest components first on a desktop
- A colour is never a day, an hour or the dimension in X.
Held by: `board-rules.core.test.ts` › never colours by a day, an hour or the dimension in X
- Bars take a colour only for a measure that adds up, because stacked parts must
  make the total.
Held by: `board-rules.core.test.ts` › colours bars only for the measures that add up

## Dimension

- A filter on time keeps days of January, hours of a day or days of a week, and
  nothing else.
Held by: `board-rules.core.test.ts` › keeps the days of January, the hours of a day and the days of a week
- A filter on a limit or on a photo keeps the four limits, or a success with or
  without a photo, and nothing else.
Held by: `board-rules.core.test.ts` › keeps the four limits, and a success with or without a photo
- A filter on a member, a task or a proposer takes any identifier, so a board that
  keeps a task discarded since still reads.
Held by: `board-rules.core.test.ts` › keeps any identifier of a %s
- A board names a friend by an identifier, never by a pseudo.
Held by: `site/src/components/organisms/BoardComposer.test.tsx` › keeps only some friends, then everyone again
