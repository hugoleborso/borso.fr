---
date: 2026-12-23
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#197'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/archipel/package.json, apps/pragma/package.json]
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
      - Which edit made it miss a file is unknown. Four planted changes were all caught on 2026-12-23: a new required field, a removed export, a new required prop of a component, and a new field reached through three inferred types.

## Root cause of occurrence

*Thought a warm build-info file gives the answer of a cold check, only sooner, actually it gives the answer of a cold check for the files the compiler thinks changed, and three agents met a file it had not thought of.*

PR #363's sweep had the first sighting and closed it as « one occurrence, not reproduced here. Dropping `--incremental` would slow every typecheck ». The price was never measured.

## Detection failure causes

- **Typing:** it is the layer that failed.
- **Local validation:** the pre-push gate runs the same script with the same file.
- **CI:** it starts with no cache, so it is right, and it is the last to speak.
- **Earlier sweep:** it asked whether the fault could be reproduced, not what the cache was worth.

## Countermeasure

The eight applications typecheck with no build-info file. Measured on this container, one run each, archipel's main configuration takes 5.5 s cold, and pragma's, the slowest, 10.9 s cold against 3.1 s warm.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file.

```diff
- "typecheck": "tsc … --noEmit --incremental --tsBuildInfoFile node_modules/.cache/tsc/tsconfig.tsbuildinfo"
+ "typecheck": "tsc … --noEmit"
```

**Proof it can fail:** nothing is left to go stale. A file with `export const probe: string = 1;` still answers `error TS2322` and exit 1.

**Similar instances:** `git grep -n "tsBuildInfoFile"` found the eight `package.json` files and nothing else that runs.
