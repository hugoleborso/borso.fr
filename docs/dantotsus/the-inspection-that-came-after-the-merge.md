---
date: 2026-12-29
introduced-at: conception
detected-at: ci
severity: medium
related-pr: '#49'
fix-commits: none (proposal under review)
eradication-kind: knowledge
eradication-paths: []
time-to-detect: 131 days
tags: [ci, gates, github-actions, testing, process, mutation]
zone: .github/workflows/full-suite.yml
recurs: [the-backstop-nobody-was-standing-behind]
---

# CI: 9 merges landed on a red `main` in December instead of 0

Status: a proposal. The operator decides whether the suite that runs after each merge goes.

## User impact

Every session starts from `main`. When it is red, nobody knows whether their
own change is good, and the operator reads an alarm for hours.

| December | Seen | Expected |
| --- | --- | --- |
| From the merge to the verdict | median 70 min, 1 in 10 past 144 (123 runs, measured) | before the merge |
| Merges made while the last verdict was red | 9 | 0 |
| Machine time of one run | 197 min, 82 % of it mutation (12 runs, measured) | what a pull request pays |
| Red jobs that showed a weak test | 3 of 47 since 26 November | all |

## Causal chain

- Nine merges landed on a red `main`.
  - Six came from sessions opened before the verdict, and the banner speaks when a session starts.
    - The verdict comes 70 minutes after the merge.
      - `full-suite.yml` grades every file of nine applications at each push. Runs also wait for each other, up to 78 min.
        - It was allowed to be slow, because it runs after the merge. Its header says « nobody waits on it ».
          - A pull request grades less, on purpose, because that run exists. `9fc3b9a40` says « Scoping pre-push is only honest because that unscoped run exists somewhere ».

The entry of 20 August already marked this line as the fault. Its repair, and
the one of 30 November, made the alarm louder.

## Root cause of occurrence

*Thought a pull request may check less, since a complete inspection follows the
merge. Actually that inspection finds its own failures, too late for whoever
could act.* (Method)

A file could be proven where it changes. 1,669 of the 1,701 graded files have
their own test (measured). The pull request judged each of them with every test
of its application, so its grade depended on files it does not touch.

## Detection failure causes

- **CI:** the red appears on `main`, where no merge waits for it.
- **The banner:** it reads finished runs. Three of the nine merges met a `main` already repaired, whose new verdict took 79 to 129 min.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| The pull request alone grades, each file by its own test | [Stryker's `testFiles`](https://stryker-mutator.io/docs/stryker-js/configuration/) | removes three of the four December defects. `ci` still runs on `main`, median 6.9 min over 55 runs, 0 red in December. **Proposed** |
| No merge while `main` is red | ours | stops none of the four defects, and refuses six merges, three of them after the repair |
| GitHub's merge queue | [GitHub](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) | offered to organisations. This repository belongs to a person |
| Leave it | ours | 197 machine minutes per merge, and the same alarm |

## Countermeasure

Shipped apart from the proposal: the graph test that timed out drew three
million pixels in a mutated loop, and is now small. Our two patches of Stryker
are deleted, because no test needs them.

## Eradication

Proposed: delete `full-suite.yml`. The change is ready, 159 lines added and 280
removed. Its tests, types and lint pass. Its workflows have not run on GitHub.

Its cost: in 48 files drawn at random, 3 are held today by the test of another
file. Such a file asks for its own test when somebody changes it.

**Reference:** none yet, the proposal waits for the operator.

```diff
-on:
-  push:
-    branches: [main]
```

| Way | Run | Result |
| --- | --- | --- |
| A merge lands before the verdict on the last one | `gh run list --workflow full-suite.yml`, on the 9 of December | passes |
| A new version of Vitest alone, which changes no graded file | `scripts/mutate-changed.sh origin/main`, read. It grades nothing | passes |
| Two pull requests, each green on an older `main`, that break each other | `gh api repos/hugoleborso/borso.fr/rulesets`, whose rule targets no branch | passes |
| A weak assertion in a fixture that three tests import | `scripts/mutate-changed.sh origin/main`, read. It grades changed sources | passes |
