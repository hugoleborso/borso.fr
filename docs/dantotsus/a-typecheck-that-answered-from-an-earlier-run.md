---
date: 2026-12-23
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#197'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/typecheck-workspace.sh, scripts/typecheck-workspace.test.ts]
time-to-detect: minutes each time, by an agent that ran plain tsc beside it
tags: [typescript, ci, gates, pnpm]
zone: apps/archipel/package.json
recurs: none (the-root-typecheck-that-checked-no-app never reached the application; here it was reached and answered wrong)
---

# A typecheck that answered from an earlier run

## User impact

An agent that breaks a type is told its work is sound. The operator then waits for CI to say otherwise.

| | Seen | Expected |
| --- | --- | --- |
| `pnpm typecheck` in archipel, 2026-12-21 11:13 | exit 0, nothing printed | the seven TS2741 errors `tsc --noEmit` printed in the same tree |
| The same command, 2026-12-21 11:38 | exit 0 | TS2724 for an export removed minutes earlier |
| pragma, PR #363 | an error on a property already removed | exit 0 |

## Causal chain

- The command printed nothing while the tree held errors.
  - It ran `tsc --noEmit --incremental --tsBuildInfoFile node_modules/.cache/tsc/tsconfig.tsbuildinfo`, and the plain command ran without the file (measured, transcripts of the two agents).
    - TypeScript 7.0.2 rechecks the files it believes a change affects, and takes the rest from the file of an earlier run.
      - It follows the imports of the changed file. A type declared with `declare global` reaches files that import nothing of it, and 7.0.2 did not recheck them (measured on 2026-12-31). In Last Loop, 4 errors planted on one global type gave 0 errors warm and 4 cold.

## Root cause of occurrence

*Thought a warm build-info file gives the answer of a cold check, only sooner, actually TypeScript 7.0.2 rechecks what imports the changed file, and a global type reaches files that do not.*

PR #363's sweep had the first sighting and closed it as « one occurrence, not reproduced here. Dropping `--incremental` would slow every typecheck ». The price was never measured.

## Detection failure causes

- **Typing:** it is the layer that failed.
- **Local validation:** the pre-push gate runs the same script with the same file.
- **CI:** it starts with no cache, so it is right, and it is the last to speak.
- **Earlier sweep:** it asked whether the fault could be reproduced, not what the cache was worth.

Whether the three sightings of the table were global types is not known, and one
does not fit: an export removed from a file, which 7.0.2 sees when it is
replayed. Their edits were not kept.

## Countermeasure

On 2026-12-23 the eight applications dropped the build-info file. Mois des Darons
merged later with the copied line, and `a53806530` took it out on 2026-12-31.
Each check then paid for the whole application, which is
[another entry](./the-check-that-starts-over-after-each-edit.md). The file came
back the same day with what follows.

## Eradication

**Type:** the state cannot outlive what it does not follow (level 2)

**Reference:** the commit that adds `scripts/typecheck-workspace.sh`.

- The compiler is 7.1.2, which follows a global type.
- The name of the state file is a hash of the compiler, the installed lockfile
  and the configurations. 7.1.2 [still misses](https://github.com/microsoft/TypeScript/issues/64967)
  a global that a dependency declares by name, with `export as namespace`.
  Installing it starts from nothing.
- No tracked file of the repository may write `export as namespace`.
- A warm run that finds an error is thrown away, and a full check answers.
- The push and CI keep no state, so what leaves the checkout is checked in full.

**Proof it can fail:** `scripts/typecheck-workspace.test.ts` plants each way. With
the lockfile out of the hash, one test fails. With 7.0.2, the global type fails.
On 105 states of Pragma, Last Loop and Archipel, made of real commits and planted
errors, the warm and the full check of 7.1.2 gave the same 366 errors. 7.0.2 gave
one stale error on 29 of the same states of Archipel.

**What is not proven:** that 7.1.2 has no other hole. The full check of the push
is what catches one.

**Similar instances:** `git grep -n "tsBuildInfoFile"` finds this script and nothing else that runs.
