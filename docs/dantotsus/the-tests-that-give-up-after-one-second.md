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
zone: apps/pragma/site/src/fake-clock.test-utils.ts
recurs: [a-retry-test-that-waited-a-fixed-number-of-turns]
---

# Pragma: 25 correct tests refuse a push instead of none

Status: a proposal. Nothing of it is shipped.

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Push of 2026-12-31, 13:18 UTC, load 48 to 55 | 24 minutes, then refused for 25 tests in 7 files | refused only for a test that fails |
| The 7 files, run again alone | 236 of 236 pass in 160 s | |

The transcript kept the end of one error only. That the others are waits cut at
1 s is inferred from the replay below and from two others.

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
2 runs out of 2 fail. Not stopped, its 4 tests pass.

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
- **The fake clock of `#610`:** `fake-clock.test-utils.ts` exists, and 3 files use it. It was written to make CI faster.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 2 starved runs out of 2 fail |
| Raise the 1 s | [Testing Library](https://testing-library.com/docs/dom-testing-library/api-async/) | Set aside: it hides the cause, and a real absence takes longer to tell |
| Put the wait on the fake clock, for every component test | ours, prototype of 6 lines over `startFakeClock` | 3 starved runs out of 3 pass. In `ConcertRegistrationsCard.test.tsx`, 2 of its 39 tests fail and need a rewrite. **Proposed** |
| Settle the reads, then draw, and use `getBy` | ours, `apps/borsouvertures/site/src/routes/trainer-page.test-utils.tsx` | Works there. Not tried in Pragma, where each page names other reads |
| Only delete the waits | ours | Not run: the content is not there on the first draw |

## Countermeasure

Proposed: the seven files take the fake clock.
`band-without-network.test.tsx` already has it and failed too. Its limit is
probably the 60 s of `testTimeout`, a second real clock (hypothesis, its error
was not kept).

## Eradication

Proposed: the setup file of the two pure projects starts the fake clock, so
`findBy` and `waitFor` count fake milliseconds for the author who still thinks
they do not count. 169 test files call one of the two, 90 of them in Pragma. How
many need a rewrite is not known.

**Reference:** none yet, the proposal waits for the operator.

| Way | Run | Result |
| --- | --- | --- |
| A `findBy` on the real clock, on a loaded machine | `ConcertFriendsCard.test.tsx` starved, 2 runs | passes |
| A `vi.waitFor` in a test that draws nothing | `git grep -n "vi.waitFor" -- 'apps/*/site/src'`, the same second by default | passes |
| A test on the fake clock whose computing outlasts `testTimeout` | the walk of `band-without-network.test.tsx`, failed in the same push | passes |
