---
status: done
summary: Every member reads the ranking against each goal, the day-by-day race and the six records in one answer, computed at each read from the valid successes and the voted points.
artifacts:
  - apps/mois-du-daron/api/src/standings/
  - apps/mois-du-daron/api/src/app.ts
  - apps/mois-du-daron/domain/paris-calendar.core.ts
  - apps/mois-du-daron/test/competition-utils.ts
  - apps/mois-du-daron/test/standings-utils.ts
  - apps/mois-du-daron/api/src/tasks/tasks.schema.test.ts
  - apps/mois-du-daron/api/src/successes/successes.schema.test.ts
  - apps/mois-du-daron/VOCABULARY.md
---

## For the next slices

- `getStandings(reading)` in `api/src/standings/standings.service.ts` answers `GET /api/standings` with `{ ranking, race, records }`. The tool `get_standings` calls the same function.
- `ranking` holds only members with a valid success. A member who is absent has 0 points, and their goal comes from `GET /api/me`.
- `race.days` lists the Paris days from 1 January to today, and `race.lines` follows the order of the ranking. Each line has one cumulative total per day. Before 1 January both lists are empty.
- `records` is a list, empty until the first valid success and then six entries in a fixed order. `kind` is the key of the label, `value` its number, and `sharedWith` how many others hold the same record. Only `biggest-day` has a `day`.
- The value of `best-ratio-task` is not rounded, so the screen and the tool round what they show.
- No answer holds a photo key. `photoVersion` works as in `GET /api/me`.

## Choices, for the pull request

- After two members tied first, the next one is third.
- The best ratio divides the points one success of the task is worth, not the points it brought in all, by the number of distinct members who did it.
- A member whose best day came twice shows the earliest one, and does not share the record with themselves.
- Names are sorted in French alphabetical order, so « É » comes with « E ».
- A success declared after the instant of the reader is not counted. This happens only on a test clock moved back.

## Checks

The core tests and the 86 back-end tests the change touches pass on Postgres. No mutant survives in the pure files changed. Lint, format and types pass. `test:core --coverage`, which CI runs, failed on the composite keys of `task_vote` and `member_task` from slices 5 and 6. Two schema tests now cover them. A later slice that adds a composite key needs the same test, so run `pnpm --filter @borso-app/mois-du-daron run test:core --coverage` before the commit. DSQL was not called.
