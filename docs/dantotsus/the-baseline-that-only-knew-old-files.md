---
date: 2026-12-18
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#525'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/blueprints/subjects.core.ts, .claude/skills/blueprint/blueprint-indexing.ts]
time-to-detect: days
tags: [gates, blueprints, meta, tooling]
zone: scripts/blueprints/subjects.core.ts
weak-point: gate-measures-nothing
recurs: [the-subject-baseline-that-forgot-nothing]
---

# The baseline that only knew old files

## User impact

The technical validator of PR #525 could not tell whether a new marker needed recording.

| | Seen | Expected |
| --- | --- | --- |
| `blueprint-indexing.ts --check` on PR #525 | exit 0, with no entry for the new `copy-text.hook.ts` (friction log, 18:31) | a check that guards the new marker |
| Files with a marker that `docs/standards/blueprint-subjects.json` recorded | 1,666 of 3,095 (measured this session, by regenerating the file from nothing) | 3,095 |
| Earlier sweeps that logged friction on the file | PRs #238, #252, #321, #324, #380-381 and #430 (`grep -l blueprint-subjects docs/features/meta/lessons-from-pr-*/inventory.md`) | none |

So 1,429 marked files (46%) could take the defect the gate exists for, a
declaration inserted under a marker, and pass.

## Causal chain

- The validator saw a new marker with no entry and a green check.
  - `listDetachedClaims` reads only the files the baseline records.
    - `acceptSubjects` adds a file only when `--accept <path>` names it, and
      nobody names a new file, because nothing refuses its absence.
      ← the faulty lines, `scripts/blueprints/subjects.core.ts` before this commit

      ```ts
      for (const [filePath, recordedSubjects] of Object.entries(recorded)) {
        const subjectsNow = claimedNow[filePath];
        if (subjectsNow === undefined) continue;
      ```

      - The baseline is a second, committed copy of what the markers state,
        written by hand, path by path.

## Root cause of occurrence

*Thought a committed snapshot of the markers was the record to compare
against, actually git already holds every file's markers at the base revision,
so the snapshot only adds a hand-written step that nobody takes for new
files.* The earlier entry
[`the-subject-baseline-that-forgot-nothing`](the-subject-baseline-that-forgot-nothing.md)
named the same Machine cause, "a second, committed copy of what the markers
already state", and fixed one symptom, deleted files, at level 2.

## Detection failure causes

- **CI and pre-commit:** both ran `--check`, which had no rule for a marked
  file absent from the baseline.
- **Kaizen:** four sweeps decided their row on this file was a no-op, because
  the refusal fired or the merge resolved it. Each friction was a symptom of
  the copy.

## Countermeasure

`--check` compares each changed file with its own content at
`git merge-base origin/main HEAD`. It flags a marker whose base subject is
still declared and whose new subject is a declaration the base did not have.
A marker moved onto a declaration that already existed passes.

Verified by the `gate-from-git` agent this session. A function planted under
the `repository-query` marker above `listTeamMembers` in
`apps/last-loop-lepin/api/src/registration/registration.repository.ts` failed
with:

```
apps/last-loop-lepin/api/src/registration/registration.repository.ts: the @FollowsBlueprint repository-query marker that named listTeamMembers at the base revision now names countPlantedRows, a declaration inserted under it, and listTeamMembers is still declared without one. A marker binds to the declaration right below it. Move the marker back above listTeamMembers, and give countPlantedRows its own marker if it follows a blueprint.
```

Moving a marker onto the existing `listMembersOfTeams` exited 0. Both plants
were reverted.

## Eradication

**Type:** structural impossibility (level 1). The committed copy is deleted,
so no file can be missing from it.

- `docs/standards/blueprint-subjects.json` is gone, and with it `--accept`,
  `acceptSubjects`, `parseSubjectBaseline`, `listVanishedFiles` and their tests.
- The base claims come from git, through the same extractor the working tree
  uses. A new file has no base and nothing to drift from. A deleted file has
  nothing to go stale.
- This also removes the merge conflicts and the 60 to 1,400-line `--accept`
  rewrites the earlier sweeps logged.

Three cases the rule does not read as a person would:

- A false positive. Someone removes marker B from a function that stays, and
  adds a new function marked B in the same change. The refusal asks them to
  keep the old marker or move it onto the new function.
- A false negative. When the same change also adds marker B to a declaration
  that already existed in that file, that addition counts as a move and
  forgives one lost claim, so an insertion beside it passes (probe 2 of the
  technical review of this sweep). The old gate caught that shape, but only
  in the 1,666 files it recorded.
- A file renamed in the change is not compared (`--no-renames
  --diff-filter=M`).

`subjects.core.ts`: 18 tests in `subjects.core.test.ts`, 100% coverage,
mutation score 100 (49 killed), measured by the agent.
