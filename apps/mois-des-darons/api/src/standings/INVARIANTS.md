# Invariants of mois-des-darons, in `api/src/standings`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Ranking

- Members with equal points share a rank, and the next rank stays empty.
Held by: `ranking.core.test.ts` › gives equal points one rank, in French alphabetical order, and leaves the next one empty
- A refused success leaves the ranking, the race and the records at the next
  read, and a member without a valid success is not ranked.
Held by: `standings.controller.test.ts` › drops the points of a refused success at once, and its author with their last one

## Race

- The race runs from 1 January to today, and stops on 31 January, Paris time.
Held by: `race.core.test.ts` › stops on 31 January, however late it is read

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
