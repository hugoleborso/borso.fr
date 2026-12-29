---
date: 2026-12-29
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#49'
fix-commits: [self]
eradication-kind: detection
eradication-paths: [scripts/wiring-survivors.sh, scripts/wiring-survivors.ts, scripts/changed-wires.core.ts, stryker.wiring.config.js, .claude/workflows/feature-pipeline.js]
time-to-detect: hours
tags: [testing, mutation, gates, validation, process]
zone: docs/standards/10-testing.md
weak-point: gate-measures-nothing
recurs: [the-hooks-the-mutation-gate-never-reads]
---

# First reviews: 68 lines could be removed with every test green, instead of 0

## User impact

The operator waits one more review round for his feature. No user saw these 68.

| | Seen | Expected |
| --- | --- | --- |
| December first technical reviews, 60 reports with a finding | 128 behaviours sent back as untested (measured) | 0 |
| Among them, the code is right and nothing would notice it leaving | 68 (sorted by one reader) | 0 |
| Talos, `TodoTopics.tsx:105` put back to its old code | 64 of 64 tests pass (measured) | a test fails |

The 60 others are wrong behaviours, and each repeats a defect listed elsewhere
in its report. This entry does not cover them.

## Causal chain

- The reviewer sends the Talos commitment deletion back on `TodoTopics.tsx`. ACTUAL 64 tests pass without the change, EXPECTED a test fails
  - The implementer hands it over with « The six gated files I touched are at 100% ». The message does not say that this file has no test
    - The mutation run says « 416 mutants instrumented in 5 files, final score 100.00 ». `TodoTopics.tsx` is not one of the 5
      - ❌ `scripts/mutate-changed.sh` selects files by suffix. The four suffixes are 27 % of the lines these branches added, `.tsx` alone 38 % (measured, overlapping branches count twice)
        - `docs/standards/10-testing.md`, *Which suffix earns a gate*, says services are « covered end to end » and has no row for a component

- Trigger: `scripts/wiring-survivors.sh f82bd34fe apps/talos/site` on `d94ce8bb3`.

## Root cause of occurrence

*Thought a file's suffix tells whether its behaviour can be wrong unseen,
actually the behaviour is also in the lines that connect the pure files, and
those are the files the gate leaves out.* (Method)

None of the 68 is a line of a gated file. 39 are in components and pages, 9 in
services, repositories, set-up and migrations, 9 in tooling, 4 in queries
(measured from the rows). In the same session, the agent told « no test renders
`TodoTopics` » wrote the test at once. It had the skill and lacked the
information.

[`the-hooks-the-mutation-gate-never-reads`](./the-hooks-the-mutation-gate-never-reads.md)
met this belief ten days earlier and added one suffix to the list.

## Detection failure causes

- **Mutation and coverage gates:** they print a success and never name the changed files they did not read.
- **Pipeline:** mutation ran once, after every slice, in an agent told to change nothing else.
- **The first version of `wiring-survivors.sh`:** it read `.tsx` files and a list of prop names. `editions.ts` is not a component, and `actions` was not on the list.
- **The table of covering tests:** it asked for one test title per behaviour. Of the 99 findings matched to a line of a spec, 68 sit under a behaviour that already had a test (measured).

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave the table of covering tests and its gate | ours | passes 68 of the 99 matched findings. Deleted |
| Add the missing suffixes to the list | ours, 19 December | the next file with no row ships unread |
| Every mutant of Stryker on a changed file | [Stryker](https://stryker-mutator.io/) | 109 mutants on one page, stopped unfinished after about 15 minutes on a shared machine |
| Put each changed block back to its base | ours | finds the Talos finding, 2 blocks of 6. Rewritten code calls functions that are gone |
| A cutter of our own | ours, the prototype of the analysis | finds the three cases. Each cut rewrites the file and runs its tests anew, and one cut read as noticed through a failure nothing explains |
| Stryker with one mutator that removes changed lines | [Google](https://ar5iv.labs.arxiv.org/html/2102.11378) grades only changed code in review | chosen. It makes the same cuts and knows which test runs each line |

The unexplained cut is `editions.ts:130`. In Stryker's coverage no test ran the
line the failure was blamed on, and the same cut replayed by hand passed 223
tests of 223. The failing test was not recorded, so its name stays unknown.
Stryker never runs a test on a line no test reaches, and a cut now counts as
noticed only when its test fails twice.

## Countermeasure

`scripts/wiring-survivors.sh <base>` cuts every changed statement, property,
attribute, element, chained call, list item, value, loop list and condition of
every changed TypeScript file. The implementer runs it on each slice, with the
files still open. It names each changed file it did not grade, and each changed
line no cut removes.

Replayed on the commits the reviewers read, on a machine shared with other agents:

| Reviewed commit | Findings named | Cuts | Lines printed | Time |
| --- | --- | --- | --- | --- |
| Talos commitment deletion, site | D14 | 118 | 24 | about 16 min |
| Same, API with its database | none was open. It names the row lock and the `where` of the deletion | 48 | 6 | 16 min 18 s |
| Last Loop, `editions.ts` | D04 and D08 | 26 | 5, the same in two runs | 2 min 59 s, then 4 min 53 s under load |
| Last Loop, three screens | 2 of 4. The other two are on lines the branch did not change | 177 | 46 | 5 min 10 s |
| Pragma, setlist editor | 4 of 6. The other two are a number and a part of a class name | 95 | 23 | 12 min 37 s |

The first row was measured before chained calls and list items were cut. About a
third of its lines only draw, such as a class name (counted by reading).

## Eradication

The rule no longer asks for a suffix. A changed line is graded because it
changed. The implementer reads the list and judges it, so nothing blocks a pull
request on it. The table of covering tests, its gate and its tests are deleted.

**Reference:** the commit adding this file.

```diff
-  - kill each survivor of `scripts/mutate-changed.sh`
-  - commit, run `check-feature-records.ts --opening`, and write the table of covering tests it asks for
+  - once your code and its tests are written, run `scripts/wiring-survivors.sh ${work.head}`
```

On the planted defects, cut at the message:

```text
site/src/lib/modal-dialog.adapter.ts:4  dialog?.focus();  (16 test(s) call it and pass without it)
site/src/lib/game-socket.hook.ts:23  queryClient.setQueryDefaults(gameKeys.all, { gcTime: 0 });  (no test calls it)
api/src/games/games.repository.ts:89  .for('share');  (49 test(s) call it and pass without it)
scripts/quality/weak-points.ts  (its run stopped before a verdict)
```

| Way | Run | Result |
| --- | --- | --- |
| A prop of a component, `actions` at `TodoTopics.tsx:105` | `scripts/wiring-survivors.sh f82bd34fe apps/talos/site` | refused |
| A refresh in a query file, `editions.ts:153` | `scripts/wiring-survivors.sh 24c8cb9d1` on that file | refused |
| A call in an adapter of the site | `scripts/wiring-survivors.sh HEAD apps/skull-king/site`, `dialog?.focus()` planted | refused |
| A call in the effect of a hook | `scripts/wiring-survivors.sh HEAD apps/skull-king/site`, planted in `apps/skull-king/site/src/lib/game-socket.hook.ts` | refused |
| A statement in an API service | `scripts/wiring-survivors.sh HEAD apps/skull-king/api`, planted in `apps/skull-king/api/src/games/my-games.service.ts` | refused |
| The `where` and the lock of a query | `scripts/wiring-survivors.sh HEAD apps/skull-king/api`, planted in `apps/skull-king/api/src/games/games.repository.ts` | refused |
| A call in a shared package | `scripts/wiring-survivors.sh HEAD packages/shared/http`, planted | refused |
| A property of a CDK construct | `scripts/wiring-survivors.sh HEAD infra/cdk`, `enableContinuousBackup` planted | refused |
| A class in a `.variants.ts` file | `scripts/wiring-survivors.sh HEAD apps/archipel/site`, planted in `apps/archipel/site/src/components/atoms/segment.variants.ts` | refused |
| A script no test imports | `scripts/wiring-survivors.sh HEAD scripts/quality/weak-points.ts`, planted, printed as not graded with exit 1 | refused |
| The default of a parameter, `delay = 500` | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted | refused |
| The value of a class field, `retries = 3` | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted | refused |
| The label of a case, `case 500:` | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted | refused |
| A `return;` with no value under a condition | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted | refused |
| A `continue;` in a loop | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted | refused |
| The list a loop reads, `['b', 'a'].toSorted()` | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted. The list becomes empty | refused |
| A line no cut removes, the head of a `switch` | `scripts/wiring-survivors.sh HEAD` on `apps/skull-king/site/src/lib/focus-when-painted.adapter.ts`, planted, printed as not graded, with its number | refused |
| The order of the list a loop reads, `.toSorted()` taken out alone | `scripts/changed-wires.core.ts`, read. The whole list is cut, never its last call | passes |
| A number or a part of a text no test checks, `PLAYLIST_OUTCOME_MS` in Pragma's `SetlistEditorPage.tsx` | `scripts/wiring-survivors.sh c265076f3` on that file, the whole value cut and noticed | passes |
| An argument in brackets, `dialog?.close('planted')` | `scripts/wiring-survivors.sh HEAD` on that file, 0 line printed | passes |
| A page, a stylesheet or a shell script | `scripts/wiring-survivors.sh HEAD apps/skull-king/site`, `index.html` changed, printed as not graded, which fails nothing | passes |
| A test deleted, its line left as it was | `scripts/wiring-survivors.sh HEAD` with `apps/skull-king/site/src/lib/focus-when-painted.adapter.test.ts` moved away | passes |
| An agent that does not run the command | `git grep -c wiring-survivors -- .husky .github`, no match | passes |
