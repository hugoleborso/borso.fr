---
date: 2026-12-15
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#493'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/last-loop-lepin/api/src/main.dev.ts, apps/last-loop-lepin/api/src/__test/test-seed.service.ts]
time-to-detect: hours
tags: [last-loop-lepin, dev-server, validation, agents]
zone: apps/last-loop-lepin/api/src/main.dev.ts
weak-point: prose-stands-in-for-a-check
recurs: none (no earlier entry on a dev entrypoint that drops a prod trigger)
---

# The dev server ran no schedule

## User impact

The users are the validators and fix agents of PR #493. Eight friction lines
from six agents say the same thing: no local schedule runs the registration
sweep, so a held seat never expires and a waitlisted runner never moves up
on the dev server (L48, L71, L78, L87, L98, L110, L120, L146). Each wrote a
throwaway tsx script against the dev database. One placed it inside
`api/src` to reach the path aliases (L120). Three more lines lost time to
tsx refusing top-level await or a scratchpad module (L87, L98, L110).

| | Seen | Expected |
| --- | --- | --- |
| A seat held past its payment deadline on the dev server | stays held until someone runs `sweepRegistrations` by hand | released within a minute, as in prod |
| Seeding `registration-open` after a race fixture | lepin-2026 stays live, so `/api/editions/current` answers it and 2027 registration is unreachable without psql (L95, L131) | the 2027 edition is current |

## Causal chain

- Validators could not reach the expiry and waitlist states the spec asks
  them to check.
  - Nothing ran `sweepRegistrations` locally.
    - In prod an EventBridge Schedule invokes the Lambda every minute with a
      `registration-sweep` event, and `api/src/main.ts` routes it to
      `sweepRegistrations`.
      - `api/src/main.dev.ts` builds the same Hono app and serves HTTP only.
        Its blueprint, `api-dev-entrypoint`, says "the only difference
        between running locally and running deployed is the adapter". PR
        #493 added a second trigger to the deployed entrypoint, and the
        dev entrypoint kept only the first. (Method)
  - The registration fixture rewrote its own edition and left the race
    fixture's edition live, so the current-edition rule kept picking it.

## Root cause of occurrence

*Thought the dev server mirrors prod because it builds the same app. Actually
prod has two triggers, HTTP and the schedule, and the dev entrypoint mirrored
one.* (Method)

## Detection failure causes

- **Tests** call `sweepRegistrations` directly, so they never need a schedule.
- **The blueprint** states the property and no check holds it.
- **Validators** logged the gap each time and worked around it, as the
  autonomy rule asks, so no run stopped on it.

## Countermeasure

`api/src/main.dev.ts` runs `sweepRegistrations` on the prod interval, read
from the constant the CDK stack also reads. The `registration-open` fixture
finishes lepin-2026 when it exists.

## Eradication

**Type:** structural impossibility (level 1). The dev server now holds both
prod triggers, so a dev-server state that prod reaches by schedule is reached
the same way, with the same interval constant.

**Reference:** this entry's commit.

**Proof it can fail:** on the dev server started with
`scripts/dev-server.sh start last-loop-lepin --as impl-app`, a signed-out
click at 13:13:56 UTC on 2026-12-15 answered `claimDeadline: 13:23:56`. The
API log printed one sweep line a minute, and at 13:25:04 the line read
`"registration.click_lost_count":1`, 68 s after the deadline (measured by the
sweep's `impl-app` agent). Before the change the dev log printed no sweep line
at all. Seeding `race-down-to-one-survivor` then `registration-open` left
`/api/editions/current` on `lepin-2027` and `lepin-2026` finished. The new
controller test fails with the fixture change commented out (measured,
1 failed, 6 passed).

**Similar instances:** `grep -rn 'ScheduleExpression\|Schedule(' apps/*/cdk`
lists the apps with a scheduled Lambda. pragma's daily `StreakReminderSchedule`
has no dev timer yet; a daily push has no state a validator waits on, so no
friction line asked for it.
