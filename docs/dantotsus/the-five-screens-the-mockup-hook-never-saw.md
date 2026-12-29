---
date: 2026-12-22
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#544'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/mockup-before-new-screen.core.ts, scripts/hooks/branch-files.core.ts, scripts/gates/spec-records.gate.ts]
time-to-detect: 1 day
tags: [hooks, process, frontend, git, borsouvertures]
zone: scripts/hooks/checks/mockup-before-new-screen.core.ts
recurs: [the-spec-the-hook-accepted-without-its-mockups]
---

# The five screens the mockup hook never saw

## User impact

| | Seen | Expected |
| --- | --- | --- |
| PR #552, five new borsouvertures screens | built with no mockup, and the hook stayed silent about them | a refusal before the first screen's code |
| The same branch, agents that never touched talos | 10 refusals naming `apps/talos/site/src/routes/ConsentPage.tsx` (counted in the friction log) | none |

The operator had answered « mockups often, not everytime » on 2026-12-21, a
mockup for each new screen. PR #552's body says none was shown.

## Causal chain

- Five screens were built without a mockup.
  - Why? The hook said nothing of them.
    - Why? It listed new files under `apps/*/site/src/routes/`, and
      borsouvertures keeps its screens in `components/organisms/`.
- The hook spoke ten times, of a screen nobody on the branch wrote.
  - Why? It compared the branch with the tip of `origin/main`. PR #546 had
    deleted `ConsentPage.tsx` from main after the branch started.
    - Why did that count as new? `git diff --diff-filter=A origin/main` lists
      every file main lacks, whoever removed it.

## Root cause of occurrence

*Thought every app keeps its screens under `routes/`, actually borsouvertures
and skull-king keep one page there and their screens in `organisms/`.* The path
came from the one talos file that motivated the hook.

*Thought a file absent from main is a file the branch added, actually main can
have deleted it.* `git help diff` says the one-commit form shows « the changes
you have in your working tree relative to the named `<commit>` », so main's own
moves are part of the answer.

## Detection failure causes

- **Unit tests:** each one placed its screen in talos's `routes/`, and the real
  git test had a main that never moved.
- **The agents:** the only refusals were plainly false, so they were logged as
  noise and nobody asked which screens the hook should have named.
- **Review:** the validators check the built screen against the spec, and the
  spec did not say a mockup was missing.

## Countermeasure

None on the shipped screens. The operator chose the default look among four
once they were built, and they are live.

## Eradication

**Type:** DevX check (level 2). A screen is a `*Page.tsx` or `*Screen.tsx` under
`routes/` or `organisms/`. A file is the branch's own when it is new both since
the fork point and against main's tip. The first drops what main deleted. The
second drops what an unfinished merge brings.

**Reference:** the commit adding this file.

```diff
+  const addedSinceFork = new Set(listAdded('--merge-base', 'origin/main'));
+  const absentFromMain = listAdded('origin/main').filter((path) => addedSinceFork.has(path));
```

**Proof it can fail:** on a checkout of `a961c8f93` with main at `0dd49757d`,
the old listing printed `ConsentPage.tsx` alone. The new one printed
`CoachScreen`, `GamePage`, `GamesScreen`, `ProgressScreen` and `TrainScreen`. A
test drives real git through a deletion on main and an unfinished merge.
Mutation score 100 %.

**Similar instances:** `grep -rn "diff-filter=A" scripts` found the same
comparison in `scripts/gates/spec-records.gate.ts`, fixed here. `agent-after-route`
reads the shared function and gets the fix with it.
