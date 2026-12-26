---
date: 2026-12-26
introduced-at: implementation
detected-at: ci
severity: low
related-pr: '#410'
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/build/clear-of-midnight.setup.js, apps/pragma/vitest.config.ts, apps/talos/vitest.config.ts]
time-to-detect: 30 days
tags: [testing, ci, pragma, talos, timezone]
zone: apps/pragma/api/src/concert-registrations/concert-registrations.controller.test.ts
recurs: none (no entry covers a test that reads the day twice)
---

# The concert tonight that was yesterday three milliseconds later

## User impact

No member saw it. `ci` on `main` was red after the merge of PR #603, on code that change does not touch ([job 160846819082](https://github.com/hugoleborso/borso.fr/actions/runs/52021503724/job/160846819082)).

| | Seen | Expected |
| --- | --- | --- |
| Sign-up of the test, at 23:00:00.010 UTC | 422, `not-an-upcoming-concert` (measured, job log) | 201 |

## Causal chain

- The test "refuses the answers once the concert is past" failed at its sign-up.
  - The API judged the concert past.
    - `isUpcomingConcert` compares the concert with the start of the day in Paris, and 23:00 UTC is midnight there in winter.
      - The test had dated the concert just before midnight, and the API read the clock just after:

        ```ts
        async function createConcert(app: Hono, cookieHeader: string, date = new Date()) {
        ```

## Root cause of occurrence

*Thought `new Date()` in a test means "today" for the whole test, actually the test and the API each read the clock, and the day can change between the two.*

`isUpcomingConcert` in `apps/pragma/api/src/concert-registrations/concert-registrations.core.ts` reads `session.date.getTime() >= startOfParisDay(now).getTime()`, with a `now` of its own.

## Detection failure causes

- **Local validation, CI and review:** the test fails only when midnight in Paris falls inside it, a few milliseconds a day.

## Countermeasure

The product rule is right, so no product code changes. The tests no longer run across midnight.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file, in the kaizen pull request of PR #603.

A setup file of `@borso/shared` runs before each database test of Pragma and Talos. When midnight in Paris is less than 30 s away, the time these suites give a test, it waits 30 s. Two tests of Talos (`agent-connection.test.ts`) ask for 60 s, and neither reads the day.

```diff
+  setupFiles: ['@borso/shared/build/clear-of-midnight'],
```

**Proof it can fail:** a test with its clock set 1.5 s before midnight creates a concert, waits 2.5 s and signs up. Without the setup file it printed `expected 422 to be 201`. With it, the test passed after the wait.

**Library considered:** Vitest's own `vi.setSystemTime` would freeze the clock of the test and not Postgres's, and sessions, limits and tokens compare the two.

**Similar instances:** `grep -rnE "new Date\(\)" apps/*/api/src --include=*.test.ts`. In Pragma, the draw, the audience and the streaks tests date a record today. In Talos, `pages.controller.test.ts` reads the day after the API wrote it. All are in the two suites. The tests of Last Loop Lepin and Mois des darons use the clock for expiries, or pass the same instant to the code.
