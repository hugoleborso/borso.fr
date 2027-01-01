---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#414'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [packages/shared/build/waits-counted-in-turns.setup.ts, scripts/vitest-coverage-gate.test.ts]
time-to-detect: weeks
tags: [testing, vitest, react, pragma, pre-push, agents]
zone: apps/pragma/site/src/components/organisms/ConcertFriendsCard.test.tsx
recurs: [a-retry-test-that-waited-a-fixed-number-of-turns]
---

# Pragma: 25 correct tests refuse a push instead of none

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
| Count the limit in turns of the program's own loop, 1 ms each at least, and none while a module loads | ours, one setup file | 236 of 236 held back, the seven files. 2,293 of 2,293 quiet, in 198 test files. **Shipped** |

The form that waits while a request is open never ends on a request that never
answers, and it has to be told of each client and each stub. Counting turns ends
always, and needs to know neither. A turn runs all that is ready. So a program
that gets 8 % of a processor does as much work in 1,000 turns as it does alone.

## Countermeasure

The seven files pass held back, 236 tests, with no change in six of them.

`band-without-network.test.tsx` opened its 36 pages in one `beforeAll`. Each
page is now read with the network in the test that compares it. What the 36 pages
show was written to a file before and after the change, and the two files are
identical.

Two tests of the tooling failed a push the same way, at the 5 s of a test.
`lint-staged-files.test.ts` linted Pragma. It lints a planted project of a few
files. `mutate-changed.test.ts` ran the script three times in one test. Each
test runs it once. No limit moved.

| Slowest test, processes stopped 1 s out of 1.2 s | Before | After |
| --- | --- | --- |
| `lint-staged-files.test.ts` | 11.2 s, 2 tests of 2 fail | 3.6 s, none fails |
| `mutate-changed.test.ts` | 4.9 s, none fails | 3.5 s, none fails |

## Eradication

`packages/shared/build/waits-counted-in-turns.setup.ts` gives `findBy` and both
`waitFor` a limit counted in turns. It refuses `expect.poll` and `vi.waitUntil`,
which read the clock, and names `vi.waitFor` in their place. Tests import the same names as before. So an author
who waits for work of the test's own program no longer depends on the machine. Every site loads it, and a test refuses a site that
does not.

It covers 199 files that wait, in nine workspaces. 13 files keep the clock. 9 of
them drive a real browser, whose work is not in the program that waits. 4 test an
API or its database.

**Reference:** the commit that adds `waits-counted-in-turns.setup.ts`.

```diff
- setupFiles: ['@borso/shared/build/jsdom-missing-apis'],
+ setupFiles: [
+   '@borso/shared/build/jsdom-missing-apis',
+   '@borso/shared/build/waits-counted-in-turns',
+ ],
```

What it does not do: a module that never finishes loading stops the count, and
the test then ends at its own time limit, without the message of Testing Library.
A test limit, 60 s in Pragma, still reads the clock. A text the product shows
after a timer of 3 s fails on a quiet machine and passes held back, so CI is the
one that refuses it.

The replay stops every process together. A real load slows each one on its own,
and no push under such a load was replayed.

**Success check.** On 2027-01-08, count the pushes of the week refused for a
component test that then passes alone. 1 on 2026-12-31, with 7 files. 0 expected.

| Way | Run | Result |
| --- | --- | --- |
| finds a text that a held back program shows after more milliseconds than the limit | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| pass its limit in milliseconds when the program is held back | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| counts no turn while a module is being loaded | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| the text is wrong | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| the request never answers | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| a timer repeats for ever | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| gives up on a check that never answers | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| not by the clock of a busy machine | `scripts/vitest-coverage-gate.test.ts` | refused |
| all that it shows with the network | `apps/pragma/site/src/routes/band-without-network.test.tsx` | refused |
| which reads the clock | `packages/shared/build/waits-counted-in-turns.setup.test.ts` | refused |
| which Vite refuses by default | `scripts/vitest-coverage-gate.test.ts` | refused |
| A module never finishes loading | `findByText` beside an `import()` that never settles, under a limit of 3 s: « Test timed out in 3000ms » | passes |
| A test takes `expect` from its context and calls `poll` | `it('…', ({ expect }) => expect.poll(() => 1).toBe(1))` passes, because the setup file refuses the imported one alone | passes |
