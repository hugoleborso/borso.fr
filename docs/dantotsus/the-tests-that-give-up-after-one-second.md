---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#414'
fix-commits: none (proposal under review)
eradication-kind: knowledge
eradication-paths: []
time-to-detect: weeks
tags: [testing, vitest, react, pragma, pre-push, agents]
zone: apps/pragma/site/src/components/organisms/ConcertFriendsCard.test.tsx
recurs: [a-retry-test-that-waited-a-fixed-number-of-turns]
---

# Pragma: 25 correct tests refuse a push instead of none

Status: a proposal. Nothing of it is shipped.

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Push of 2026-12-31, 13:18 UTC, load 48 to 55 | 24 minutes, then refused for 25 tests in 7 files | refused only for a test that fails |
| The 7 files, run again alone | 236 of 236 pass in 160 s | |

The transcript kept the end of one error only. For the other files the replay
below stands in for it.

## Causal chain

- `ConcertFriendsCard.test.tsx` fails with « Unable to find an element with the
  text: 3% · 5/150 », and the element was about to be drawn.
  - because `findByText` stops after 1,000 ms of the clock on the wall:

    ```js
    asyncUtilTimeout: 1000, // @testing-library/dom, dist/config.js
    ```

    - because the test runs on the real clock, so the second also counts the time
      the processor gives to other programs. At a load of 50 on four processors a
      program gets about 8 % of one (calculated).
      - because waiting on a condition was taught here as the wait that does not
        depend on the machine.

**Trigger.** The same file, its processes stopped 1.2 s out of every 1.3 s:
2 runs out of 2 fail. Not stopped, its 4 tests pass. Held back the same way,
the seven files of the push all fail. The five others that wait lose 12 tests of
39, 6 of 46, 3 of 33, 2 of 22 and 1 of 24, one run each.

`band-without-network.test.tsx` has another limit. It waits on no condition. Its
`beforeAll` opens every page of the application, and stops at 60 s:
« Hook timed out in 60000ms ». Its 68 tests are then skipped.

## Root cause of occurrence

*Thought waiting for a condition frees a test from the speed of the machine,
actually `waitFor` and `findBy` wait for the condition or for one second of real
time, whichever comes first.* (Method)

[The entry of 2026-11-12](./a-retry-test-that-waited-a-fixed-number-of-turns.md)
replaced a budget of turns with `waitFor`, and proposed it for 23 other files:
« No test could then wait on a budget ». The second is a budget.

## Detection failure causes

- **CI:** each of its jobs has a machine to itself. No test failed there in the 103 runs of `core-ungated` since 2026-12-27.
- **The replay alone:** it passes, so the failure was filed as load. [The knowledge entry](../knowledge/a-timeout-under-parallel-gates-is-not-a-regression.md) says to run again alone.

## Options

Each form was put on copies of the six files that wait, 168 tests, and run once
quiet. « Held back » is the replay of the trigger.

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | The seven files fail held back |
| Raise the 1 s | [Testing Library](https://testing-library.com/docs/dom-testing-library/api-async/) | Set aside: it hides the cause, and a real absence takes longer to tell |
| The fake clock | ours, prototype | Refused. `waitFor` then gives up after about 20 turns, so real work such as a file read fails sooner. That is the defect of 2026-11-12 again |
| Wait until every read has answered, then `getBy` | ours, `apps/borsouvertures/site/src/routes/trainer-page.test-utils.tsx` does it by hand | Quiet, tests fail in 3 of the 4 files that ran. Some tests hold an answer back on purpose, and this wait then never ends (inferred) |
| Wait until the page stands still for 3 turns, then `getBy` | ours, prototype | Quiet, 19 tests of 168 fail in 2 files. Another budget of turns |
| Read after each turn, give up when no request is open, no list is being read and the page stands still | ours, prototype | 168 of 168 quiet, and 168 of 168 held back. It leaves `band-without-network` as it is |
| Only delete the waits | ours | Not run: the content is not there on the first draw |

## Countermeasure

Proposed, not built. The brief of this work was to build only if the seven files
pass held back. Six do with the last form, and `band-without-network` does not.
For that one, the walk done in one `beforeAll` has to be cut into one test per
page, which was not tried.

## Eradication

Proposed: one module gives the tests of components their `screen`, `within` and
`waitFor`, in that form, and the lint refuses the ones of Testing Library. The
author who thinks a wait has no limit is then right, as long as something is
still going on that the module sees. It sees requests and lists. A page imported
on demand or a timer is not one of them, and still ends after 3 turns.

**Reference:** none yet, the proposal waits for a decision.

**Success check.** On the day it ships, hold the seven files back with a program
that stops them 1.2 s out of 1.3 s. 0 file of 7 may fail. Today
the seven fail.

| Way | Run | Result |
| --- | --- | --- |
| A `findBy` on the real clock, on a loaded machine | `ConcertFriendsCard.test.tsx` held back, 2 runs | passes |
| A `vi.waitFor` in a test that draws nothing | `git grep -n "vi.waitFor" -- 'apps/*/site/src'`, the same second by default | passes |
| A `beforeAll` whose computing outlasts its 60 s | `band-without-network.test.tsx` held back | passes |
