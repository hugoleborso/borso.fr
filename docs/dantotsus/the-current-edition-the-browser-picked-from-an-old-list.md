---
date: 2026-12-27
introduced-at: conception
detected-at: review
severity: high
related-pr: none (the choice was made in 181163924, on the branch of PR 31)
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/last-loop-lepin/api/src/edition/edition.core.ts, apps/last-loop-lepin/site/src/lib/queries/editions.ts]
time-to-detect: months
tags: [react, tanstack-query, optimistic-updates, last-loop-lepin, blueprints]
zone: apps/last-loop-lepin/site/src/lib/queries
recurs: [the-blueprint-that-mandated-the-refetch-that-undid-it]
---

# Last Loop: last year's race shown after « Démarrer » instead of the race just started

## User impact

Found by the reviews of PR #615. No organiser reported it. The first row was replayed in a browser at 375 x 667, on the version live before that pull request, with seeded data.

| | Seen | Expected |
| --- | --- | --- |
| « Démarrer » pressed, with a list of editions read earlier | Last year's race on every tab | The race just started |
| Two deletions in a row | The first deleted edition comes back | It stays gone |
| A deletion, with the list never read | The deleted edition stays | The next edition |

## Causal chain

- The page of the organisers shows `lepin-2026`, live, where `lepin-2027` has just started.
  - The cache entry `['editions', 'current']` holds `lepin-2026`.
    - The answer of the server named no edition, so the page picked one from its cached list.

      ```ts
      queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), {
        edition: selectCurrentEdition(list.editions), // ❌ the list may be old
      });
      ```

      - The list was read by « Archives », before the other phone finished the race of 2026.

Reports 0600, 0640, 0740, 1300 and 1430 of `docs/features/meta/offline-writes-fail-at-once/validation/` each found one more order of reads that broke it. Each fix added a guard to the pick.

## Root cause of occurrence

*Thought the browser holds every field the choice reads, so it can choose as the server does. Actually it holds the rows as they were when the list was last read, and the choice depends on rows other people change.*

The commit [`181163924`](https://github.com/hugoleborso/borso.fr/commit/181163924) says it:

> so the client now holds every field the projection reads, and the argument no longer stood.

Its reason was sound. A refetch right after the write could read the state from before it. `docs/standards/06-data-fetching.md` then taught the pick as the model to follow.

## Detection failure causes

- **Typing:** an old list has the type of a fresh one.
- **Tests:** none put a list in the cache beside a current edition that differed from it.
- **Review:** the first four rounds on PR #615 read the messages of failures. The pick was read once a visual run deleted an edition and it stayed.

## Countermeasure

With the pick removed from the old version and nothing else changed, the same replay shows the race just started.

Every write of an edition answers with `currentEdition`, picked by the server from the rows it has just written, and the page shows it. Seen in a browser on the seeded application, with the list never read. Finishing `lepin-2026` moves the page to `lepin-2027`, and deleting `lepin-2027` moves it back.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file.

```diff
-  queryClient.setQueryData(editionKeys.current(), { edition: selectCurrentEdition(list.editions) });
+  queryClient.setQueryData(editionKeys.current(), { edition: currentEdition });
```

The pick left `domain/` for the API, where `borso/no-api-import-in-site` refuses its import from the site. The snapshot, the rollback and the three functions that kept two cache entries in agreement are deleted. The standard and the blueprint that taught the pick now say the opposite.

**Proof it can fail:** with the live edition of the cached list planted back in place of the answer, `current-edition.test.tsx` fails:

```
× is the race just started, though a list read before still calls last year live
-   "slug": "lepin-2026",
+   "slug": "lepin-2025",
```

**Similar instances:** `grep -rn "FollowsBlueprint domain-shared-selection" apps/*/domain apps/*/site` lists the other rules both sides read. None of Last Loop's picks a row from a cached collection.
