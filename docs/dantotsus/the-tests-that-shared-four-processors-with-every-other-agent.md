---
date: 2026-12-31
introduced-at: conception
detected-at: local
severity: medium
related-pr: '#633'
fix-commits: none (proposal under review)
eradication-kind: knowledge
eradication-paths: []
time-to-detect: hours
tags: [vitest, agents, sandbox, testing, kaizen]
zone: .claude/workflows/kaizen.js
recurs: [the-gates-that-timed-each-other-out]
---

# Kaizen: the core tests of Last Loop take 450 s in an agent's hands instead of 53 s

Status: a proposal. The operator chooses how many builds run at once. Nothing of it is shipped.

## User impact

The operator asked why each agent task spends so long on tests. The same suites,
with nearly the same tests, take five times longer here than in CI.

| Suite, on 2026-12-31 | Seen, one agent among the others | Expected, CI the same day |
| --- | --- | --- |
| `packages/shared`, whole | 201 s for 602 tests, load 42 to 70 | 19 s, median step |
| Last Loop, `core` | 450 s for 2,477 tests | 49 s, median step. One run read, 53 s for 2,467 tests |
| Talos, `api/src` | 343 s | 83 s, median step |
| Last Loop, `back-e2e` | 238 s for 474 tests | 85 s, median step |
| The four | 1,231 s | 236 s |

CI's machine is not this one, and its processors were not compared. The shared
suite gives a second reading on this machine: 66 s at a load of 10 to 27.

Where the minutes went, for the 11 builds first measured:

| Minutes, 10:57 to 12:17 UTC | |
| --- | --- |
| With a command that holds a test and names its files or project, counted from when it was sent | 123 |
| of which waiting for the command sent before it in the same message | 26 |
| of which running | 96 |
| of the 96, Vitest by its own count | at least 35 |
| of the 96, measured as something else in the same command (types, lint, mutation, a `sleep`) | 24 |
| of the 96, not separable, because the output was cut | 37 |

Why each command ran, over the 96 minutes, then over the 614 minutes of the day:

| | 67 commands, 96 min | 495 commands, 614 min |
| --- | --- | --- |
| First run of these files by this agent | 36 % | 26 % |
| Same files, after a change | 33 % | 35 % |
| A defect planted on purpose | 31 % | 36 % |
| Same files, nothing changed | 0.3 min | 13.8 min, 2 % |

The text of the commands decides the row, so a change counts even when it did
not concern these tests. Another 25 minutes of the day are test stations running
files the builder had run. That is how the kaizen checks a build.

## Causal chain

- The core tests of Last Loop take 450 s.
  - because the load was 28 to 70 on four processors, 47 at the median.
    - because 4.2 agents on average, and up to 9, ran tests, types, lint or
      mutation at the same instant. Vitest takes `maxWorkers: '100%'` when the
      agent sets nothing, so one run already fills the machine.
      - because the workflow starts every build at once, 21 subjects with this flag:

        ```js
        if (isBuiltApart) return buildFrom(study, branch); // ← no build waits for a processor
        ```

        - because the wait it removed was the one between builds. Its commit says
          « building one after the other made the last one wait for all the others ».

**Trigger.** Six copies of one small Pragma run, started together. Each answers
after 36 s, then 24 s on a second try. The first copy to run without the five
others answers after 8 s, then 7 s.

## Root cause of occurrence

*Thought builds started together each take the time they take alone, actually
they divide four processors, so each one lasts longer and the computing is the
same.* (Method)

`924ffaa0c` weighs the wait between builds, and says nothing of processors. The
operator had asked for the most parallel run, on the ground that tokens were
plentiful. No figure told him the processors were the limit.

## Detection failure causes

- **The lock of the push:** it lets one push run at a time. The commands agents type never take it.
- **The 1 s waits of the tests:** they did fail under the load, and read as broken tests. See [the entry on them](./the-tests-that-give-up-after-one-second.md).
- **The first counts of this analysis:** they counted a command from when it was sent, and as a whole. That hid the queue and the other checks inside it.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | the figures above |
| Make each test run wait its turn, as the push does | ours, tried with six copies, twice | Mean answer 27 and 28 s, against 36 and 24 s together. The last one ends at 46 and 50 s, against 36 and 24 s. No gain, set aside |
| Four builds at once, the others wait | ours, prototype. The 28 tests of the workflow pass | Not run on a real kaizen. With 2.0 agents checking at once instead of 4.2, the load was 20 instead of 47, measured the same day. Computing is the same, so the last build does not end sooner. **Proposed** |
| Each build in a cloud session of its own | the `create_session` tool of this session, and [Nx](https://nx.dev/docs/features/ci-features/distribute-task-execution) spreads the tasks of a CI over several machines | Not tried. It adds capacity, so it is the operator's to decide |
| Plant each defect once, by the test station alone | ours, calculated | The builders spent 91 min of the day in commands that plant and test. Part of it would go, and the builder would learn later that his gate lets one through |
| Only delete: remove `isBuiltApart` | ours, the mode before `924ffaa0c` | Builds in line again. The last of 21 waits for 20 |

## Countermeasure

Proposed: four lanes in `kaizen.js`. Each build takes the next lane and waits
for the one before it there.

## Eradication

Proposed: the workflow holds the number, so nobody who starts a kaizen can start
all its builds at once.

**Reference:** none yet, the proposal waits for the operator.

| Way | Run | Result |
| --- | --- | --- |
| Every build of one kaizen started at once | `isBuiltApart: true` with 21 groups, on 2026-12-31 | passes |
| Several workflows started side by side, one subject each | three runs of the workflow started within 30 s, on 2026-12-31 at `15:43` UTC. Four lanes in each would not hold them | passes |
