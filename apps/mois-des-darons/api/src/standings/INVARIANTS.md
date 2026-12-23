# Invariants of mois-des-darons, in `api/src/standings`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Ranking

- Members with equal points share a rank, and the next rank stays empty.
Held by: `ranking.core.test.ts` › gives equal points one rank, in French alphabetical order, and leaves the next one empty
- A refused success leaves the ranking, the race, the calendar and the records at
  the next read, and a member without a valid success is not ranked.
Held by: `standings.controller.test.ts` › drops the points of a refused success at once, and its author with their last one

## Waiting member

- Every member reads the goal of every other member, before the month and during
  it. A member with a goal and no valid success is waiting, without a rank or
  points.
Held by: `standings.controller.test.ts` › shows everyone the goal of each member still without a success, before the month and during it
- An account with neither a goal nor a valid success is in neither list.
Held by: `ranking.core.test.ts` › leaves out who is ranked, and who picked no goal

## Race

- The race runs from 1 January to today, and stops on 31 January, Paris time.
Held by: `race.core.test.ts` › stops on 31 January, however late it is read

## Calendar

- The points of the days add up to the points of the ranking, and a refused
  success is in neither.
Held by: `standings.controller.test.ts` › counts on the calendar what the ranking counts, day by day and without a refused success
- Every January day already begun in Paris is there, a day without a success
  included.
Held by: `calendar.core.test.ts` › keeps in its place a day nobody scored on

## Record

- A tie names the first holder in French alphabetical order and counts the
  others.
Held by: `records.core.test.ts` › name the first task in French alphabetical order and count the others that share it
- The best ratio divides the points one success is worth by the number of
  distinct members who did the task.
Held by: `records.core.test.ts` › divides the points of a task by the members who did it, each counted once
- A member whose best day came twice does not share the biggest day with
  themselves. The earliest one is named.
Held by: `records.core.test.ts` › keeps the earliest of two equal days of one member, who shares it with nobody
