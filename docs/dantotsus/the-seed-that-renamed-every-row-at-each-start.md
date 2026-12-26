---
date: 2026-12-26
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: none (the local seed has drawn its ids since it was written; PR #593 is where eight validation runs met it)
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/persistence/database/local-schema.setup.ts, apps/pragma/test/dev-database.setup.ts, apps/pragma/api/src/__test/test-seed-gear.core.ts, apps/pragma/api/src/__test/test-seed-fixture.core.ts]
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
  - Five more ids came from `randomUUID()` in two seed files.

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

`seedWithStableIds` runs the seed while each random default counts instead, as a
version 4 uuid made from the table's name and the row's rank. Then it puts
`gen_random_uuid()` back. The five ids of the seed files are constants.

## Eradication

**Type:** structural impossibility (level 1). A row the local seed writes through a
column default cannot get another id.

**Reference:** the commit adding this file.

```diff
- const summary = await seedPreviewFixture(now, DEVELOPMENT_API_ORIGIN);
+ const summary = await seedWithStableIds('pragma', async () => {
```

**Proof it can fail:** with the column defaults alone, two seeds in a row differed
on five ids of 119, the four gear items and one inspiration. With the constants
they differ on none (measured), and no counting default is left on the schema.

**Similar instances:** `grep -rn 'defaultRandom()' apps/*/api/src` finds talos,
skull-king, banana-rush and last-loop-lepin. The last two seed no row. A game of
skull-king opens by its fixed code. No friction line names an id of talos.
