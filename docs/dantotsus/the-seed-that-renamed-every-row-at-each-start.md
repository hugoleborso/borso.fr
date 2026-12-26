---
date: 2026-12-26
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: none (the local seed has drawn its ids since it was written; PR #593 is where eight validation runs met it)
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/persistence/database/local-schema.setup.ts, apps/pragma/test/dev-database.setup.ts, apps/pragma/test/stable-seed.test.ts]
time-to-detect: 13 hours
tags: [seed, local-dev, visual-validation, agents, postgres]
zone: apps/pragma/test/dev-database.setup.ts
recurs: [four-fixes-that-each-moved-the-squeeze]
---

# The seed that renamed every row at each start

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Seven of the friction lines of PR #593, 05:27 to 12:20 UTC | Kept scripts opened pages that "cannot be found". Validators replaced eight, then nine, ids by hand before the first browser action | A recheck runs the scripts of the run before it |

## Causal chain

- A recheck's scripts name rows that do not exist.
  - The recheck runs in a new worktree, which has its own database.
    - `pnpm dev:db` seeds it, and each row takes its id from the column default, `gen_random_uuid()`.
  - Thirteen more come from `randomUUID()`: the gear, one inspiration, the sign-in accounts and the assistant grant.

## Root cause of occurrence

*Thought the seed gives every run the same data, actually it gives the same titles under new ids, and an address in pragma is an id.*

The validator's definition says "Run the scripts of that folder to create the
rows". PR #589's sweep made those scripts take the URL, the session and the
folder as arguments. The ids stayed inside, because the seed was taken as fixed.

## Detection failure causes

- **Local:** a person follows links from the home page and never types an id.
- **Tests:** each test creates its rows and reads their ids back.
- **Sweeps:** PR #589 row 04 treated the arguments of the scripts and not the data they name.

## Countermeasure

`seedWithStableIds` runs the seed while nothing draws: each random column default
and `randomUUID` count instead. `randomUUID` then draws again, and the columns go on
counting, so a row a script adds keeps its id when the column gives it. A row whose id the
API draws, such as a setlist break, does not. The seed
files are unchanged.

## Eradication

**Type:** structural impossibility (level 1). While the local seed runs, neither the
database nor Node can draw an id.

**Reference:** the commit adding this file.

```diff
- const summary = await seedPreviewFixture(now, DEVELOPMENT_API_ORIGIN);
+ const summary = await seedWithStableIds('pragma', async () => {
```

**Proof it can fail:** `apps/pragma/test/stable-seed.test.ts` seeds twice and compares
every id of the schema. The first version of the fix counted only in the database
and set five ids by hand. It left eight ids moving, among them the address of the
assistant grant, and the technical review found them. Two starts now give the same
197 ids (measured).

**Similar instances:** `grep -rlnE 'defaultRandom\(\)|randomUUID' apps/*/api/src apps/*/test`
finds the other seeds. banana-rush and last-loop-lepin seed no row, and a game of
skull-king opens by its fixed code.
The seed of mois-des-darons signed its members up in parallel, so counting left some of
its 164 ids moving. It now signs them up one after the other, and it and talos take the
same helper. Two starts of each give the same ids, except the events of
talos, whose id carries their time (measured).
