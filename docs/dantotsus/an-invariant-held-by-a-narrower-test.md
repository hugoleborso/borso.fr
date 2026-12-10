---
date: 2026-12-10
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#480'
fix-commits: [6c99dbc8]
eradication-level: 4
eradication-paths: [apps/borsouvertures/site/src/openings/loadOpenings.test.ts, apps/borsouvertures/site/src/openings/INVARIANTS.md]
time-to-detect: months
tags: [borsouvertures, invariants, tests, validation]
zone: apps/borsouvertures/site/src/openings
recurs: none (the-merge-hook-asked-the-one-api-the-proxy-refuses is a hook hiding an error, not a rule held by the wrong test)
---

# An invariant held by a test narrower than the rule

## User impact

If the downloaded openings file of borsouvertures had the wrong shape, the whole app went blank, tab bar included. It showed neither the bundled openings nor the failure panel.

| | Seen | Expected |
| --- | --- | --- |
| `/openings.json` answers `[{ "id": 1 }]` | blank page, one `ExplorerForLoad` error in the console (measured by the first visual validation of PR #480) | the bundled openings, as for a refused or non-JSON download |

No user has reported it. The served file is the bundled one, so it would take a bad deploy or a cache serving another file.

## Causal chain

1. `openings-source.adapter.ts` returned `null` for a refused request, a network failure and a body that is not JSON.
2. `loadOpenings.ts` called `parseOpenings(body)` on any other body, outside its `try`. `parseOpenings` throws on a wrong shape.
3. Nothing between the loader and the screen caught the throw, so React unmounted the tree.
4. `INVARIANTS.md` said "A malformed download of the openings counts as no download", held by the adapter test *answers with nothing when the body is not a document*. That test only sends a body that is not JSON.

## Root cause of occurrence

**Method.** The rule was written for the whole download path, and its *Held by* named the first test whose title matched. A wrong-shaped document is malformed too, but it is parsed one layer up, in the loader, which had no test at all. PR #478 paired each rule with one existing test on 2026-12-10, and nothing checked that the test exercised every case the rule's words cover.

## Detection failure causes

- `loadOpenings.ts` has no layer suffix, so the 100% coverage and mutation gates, which read `.core`, `.utils` and `.adapter` files, never looked at it.
- The technical validation of #478 checked that each *Held by* names a test that exists (`check-vocabulary-paths`), not that the test covers the rule.
- It surfaced only because the visual validator of PR #480 tried a malformed file as an edge case of an unrelated change.

## Countermeasure

PR #480 (commit 2ba3a4c2 on its branch, squashed into 6c99dbc8) parses the download inside a `try` and falls back to the bundled copy, logging one warning (`loadOpenings.ts`).

## Eradication

**Type:** Detection (level 4). `loadOpenings.test.ts` sends a wrong-shaped download, a `null` and a valid one, and `INVARIANTS.md` names its malformed case as the rule's holder.

**Proof it can fail:** with the pre-fix `loadOpenings.ts` restored, the test *falls back to the bundled openings when the download is malformed, and says so once* failed (1 failed, 2 passed). It passed with the fix.

**Rejected, structural (level 1):** moving `parseOpenings` into the adapter, so it returns `Opening[] | null` and no caller can parse outside its guard. The loader is the one caller and its test now refuses the defect, so the move would rewrite the gated adapter and its mutation suite for the same guarantee. Reconsider it when a second caller reads the download. **Rejected, check (level 2):** a gate that a *Held by* test covers every case a rule names cannot read the rule's words.
