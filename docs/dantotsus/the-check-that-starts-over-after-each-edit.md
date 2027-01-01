---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#564'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [scripts/typecheck-workspace.sh, pnpm-workspace.yaml]
time-to-detect: eight days
tags: [typescript, agents, testing, pnpm, ci]
zone: apps/pragma/package.json
recurs: none (a-typecheck-that-answered-from-an-earlier-run is about a wrong answer, this one is about the price of the right one)
---

# Pragma: 26 s to check the types after one edited component instead of 10 s

## User impact

The operator asked why each agent task spends so long on tests. His guess was
that the tests are slow, and that agents and hooks rerun everything all the time.

| Commands of agents holding a check, on 2026-12-31 | Minutes |
| --- | --- |
| All of them | 1,430 |
| With a test | 614 |
| With lint or types and no test | 550 |

Over the test commands, a quarter are the first run of these files by the agent.
Up to 70 % run the same files again after an edit. 2 % run them again with
nothing changed, 5 % at most. So agents rarely rerun for nothing. They edit and
check again, and the price of that check is what they wait for.

| One component of Pragma edited, then checked, load 17 to 27 | Seen | Expected |
| --- | --- | --- |
| Types, wait, two runs | 23.7 and 27.8 s | 11.8 and 7.6 s |
| Types, computing | 34.3 and 30.3 s | 10.2 and 9.2 s |

« Expected » is the same check once repaired. The other two checks of the same
edit are lint, 4.7 to 5.5 s, and the four tests of the component, 5.5 s.

## Causal chain

- An agent edits `ConcertFriendsCard.tsx` and waits 26 s for the types.
  - because `tsc` reads and checks the 2,119 files of Pragma, and 4 import this one:

    ```json
    "typecheck": "tsc -p tsconfig.cdk.json --noEmit && tsc --noEmit"
    ```

    - because the option that keeps the work of the last run was taken out on
      2026-12-23. It had answered « no error » on a tree that held some.
      - because the repair took out the option and kept neither the edits nor
        the state that had lied, so nobody could look for the cause.
        - TypeScript 7.0.2 misses a change of a global type (measured).
          **Hypothesis:** the December errors came from it. One does not fit, an
          export removed from `due-work.core.ts`. Replayed on 7.0.2, that
          change is seen.

**Trigger.** In `apps/pragma`, add a line to
`site/src/components/organisms/ConcertFriendsCard.tsx`, then `pnpm run typecheck`.

The load multiplies this price. The whole suite of `packages/shared` takes 201 s
at a load of 42 to 70, 66 s at 10 to 27, and 19 s in CI. Making each command wait
its turn moves the wait and removes none of it (six copies, two trials).

## Root cause of occurrence

*Thought a check that keeps its last run cannot be trusted, actually TypeScript
7.0.2 did not follow one kind of change, a global type, and 7.1.2 follows it.*
(Machine)

This is the one defect of 7.0.2 anyone has shown. On random edits of a small
project, the state hid an error in 28 states of 120 with global types, and in 0
of 180 without. 7.1.2 hid none in 480.

Replay in Last Loop, 4 errors planted on a global type. 7.0.2 gives 0 errors with
the state kept and 4 without. 7.1.2 gives 4 and 4.

## Detection failure causes

- **The entry of 2026-12-23:** it measured 10.9 s against 3.1 s on a quiet machine, one run. It did not count how often agents pay it, 343 type checks on 2026-12-31, 274 of them not the first of their agent.
- **The first analyses of this entry:** they looked at the tests, because the question named them. Types and lint without a test hold 550 minutes.
- **CI:** it checks once per push, on a machine of its own.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours, measured | 23.7 and 27.8 s |
| Only change the compiler, 7.0.2 to 7.1.2 | ours, measured | A full check of the main configuration falls from 28 and 32 s to 14 and 16 s. An edit still costs a full check |
| Keep the state on 7.0.2 | ours, the state before 2026-12-23 | It misses global types. Refused |
| Keep the state on 7.1.2, with what it misses covered | [TypeScript, `incremental`](https://www.typescriptlang.org/tsconfig/incremental.html), the cover is ours | 11.8 and 7.6 s. **Shipped** |
| Lint less of the program for one file | ours, `scripts/lint-staged-files.sh` already does | It missed 2 errors on a planted file and told 1 false one on another, because it left out the sources that widen a type. **Repaired**, for 0.2 s |
| Lint with the whole program at each commit | ours, measured | Exact, but 6.5 to 7.2 s for one component of Pragma against 4.0 to 5.6 s, three runs at a load of 21. Over the 4 s the operator gave the commit. Kept for a commit with a finding |
| Keep what Vitest transformed | ours, `vitest --experimental.fsModuleCache` | 5.5 s falls to 4.1 and 3.3 s, one file. Its answers were not put to the test, and it is experimental. Not proposed |
| Only delete: no type check before the push | ours, reasoned | The error comes back from the push, minutes later. Set aside |

## Countermeasure

Every `typecheck` script calls `scripts/typecheck-workspace.sh`. It keeps the
state of `tsc` in the checkout, out of git.

| Wait in seconds, two runs, both configurations | Pragma before | Pragma after | Last Loop before | Last Loop after |
| --- | --- | --- | --- | --- |
| First run | 34.6, 36.7 | 23.3, 17.4 | 13.5, 14.1 | 9.6, 9.5 |
| Nothing changed | 26.9, 37.2 | 7.0, 4.6 | 15.1, 13.6 | 5.4, 4.7 |
| One component changed | 23.7, 27.8 | 11.8, 7.6 | 8.5, 10.4 | 6.8, 6.6 |
| The same one again | 23.0, 24.8 | 8.8, 6.7 | 12.0, 13.3 | 5.1, 4.8 |
| An error in it | 27.7, 34.8 | 26.3, 21.3 | 14.8, 14.7 | 12.6, 13.2 |

These figures add two changes. On 7.1.2 alone, from nothing, one component costs
22.3 and 17.9 s. So the state saves about 10 s, and loses a few when there is an
error, because the check then runs twice.

**Where it saves nothing.** When an exported type changes, or at the first edit
of a file many others import, `tsc` checks what depends on it, up to everything.
On 105 states made of real commits and planted errors, keeping the state changed
the median wait little: 10.8 s against 11.3 s in Pragma, 4.8 against 4.1 in
Archipel.

The lint of a commit had the same fault as the state of `tsc`: a fast answer
nobody compared with the slow one. Its small program now holds every source that
declares a global or widens a module. Equal blocks count once, because 29 files of
Pragma repeat the same one. And it decides only that nothing is wrong. When it
finds something, the plain oxlint answers.

One more error was lost in the report. `sort -u` with keys keeps one line per
position, and two rules had told of line 6, column 7. So a trial printed one line
where the full lint prints two. That report is gone.

| Wait in seconds, three runs, load 14 at the last one | Before | After |
| --- | --- | --- |
| One component of Pragma | 2.9, 3.0, 2.9 | 3.1, 3.2, 3.0 |
| Six files of five workspaces and the tooling | 4.3, 4.4, 4.2 | 4.7, 4.4, 4.7 |
| One store of Archipel | 1.3, 1.3, 1.4 | 1.4, 1.5, 1.4 |
| A file with an error, in Pragma, one run | 0.9 | 5.3 |

It still misses one kind: a type that only a dependency widens, through a source
no staged file imports. The push finds it.

## Eradication

An application has no `tsc` line of its own to get wrong, and the script starts
from nothing whenever the compiler, the lockfile or the configurations change.
The push and CI always start from nothing, so a hole nobody knows is caught
there. When the push finds an error the kept state hides, the script saves that
state, the commit and the edits, and logs it. The December edits were lost.
The next ones stay until the checkout is removed, and the friction log says
where they are.

The push does not check the types of `scripts/`, `.claude/skills/` and
`lint-rules/`. The commit does, with the state, then CI without. Nor does it check
those of `infra/`, which CI alone checks.

**Reference:** the commit that adds `scripts/typecheck-workspace.sh`.

```diff
- "typecheck": "tsc -p tsconfig.cdk.json --noEmit && tsc --noEmit"
+ "typecheck": "../../scripts/typecheck-workspace.sh tsconfig.cdk.json tsconfig.json"
```

**Success check.** On 2027-01-07, read the median of the lines
« [typecheck] … s in apps/pragma » in the transcripts of a session that changed
Pragma, its agents included. The script prints one at each run. 23.7 and 27.8 s
before, 12 s or less expected. `git log -S'the kept state of tsc answers clean' --
docs/kaizen` prints nothing, or each hidden error it names has its cause here.

| Way | Run | Result |
| --- | --- | --- |
| finds each error that hangs on a type another source widens, two on one spot included | `scripts/lint-staged-files.test.ts` | refused |
| reads a global that another source declares | `scripts/lint-staged-files.test.ts` | refused |
| An edit starts the whole application over | `pnpm run typecheck` in `apps/pragma`, second row of the table above | refused |
| the file that changed | `scripts/typecheck-workspace.test.ts` | refused |
| a file that reads it | `scripts/typecheck-workspace.test.ts` | refused |
| a file that reads a type made global, which TypeScript 7.0.2 missed | `scripts/typecheck-workspace.test.ts` | refused |
| every file, for an option turned on | `scripts/typecheck-workspace.test.ts` | refused |
| sees a file that is gone | `scripts/typecheck-workspace.test.ts` | refused |
| does not repeat an error already repaired, which TypeScript 7.1.2 does on its own | `scripts/typecheck-workspace.test.ts` | refused |
| follows a switch of branch, both ways | `scripts/typecheck-workspace.test.ts` | refused |
| starts from nothing when a dependency is installed, whose global types tsc does not follow | `scripts/typecheck-workspace.test.ts` | refused |
| answers each of several checks at once, and keeps one whole state | `scripts/typecheck-workspace.test.ts` | refused |
| keeps what shows that its state hid an error, when a check from nothing finds it | `scripts/typecheck-workspace.test.ts` | refused |
| A staged file reads a type that only a dependency widens | `scripts/lint-staged-files.sh` answers clean, and the push refuses | passes |
| is what every workspace calls, so none types tsc by hand | `scripts/typecheck-workspace.test.ts` | refused |
