---
date: 2026-12-17
introduced-at: conception
detected-at: production
severity: medium
related-pr: '#523'
fix-commits: [self, 0bffcc0b6]
eradication-level: 1
eradication-paths: [apps/pragma/site/src/lib/stage-interaction.core.ts, apps/pragma/site/src/routes/sessions/gear-stage.core.ts, apps/pragma/api/src/__test/test-seed-gear.core.ts]
time-to-detect: days
tags: [pragma, frontend, spec, visual-validation, testing]
zone: apps/pragma/site/src/lib/stage-model.adapter.ts
recurs: none (the first entry about the 3D stage, shipped by PR #509)
---

# The stage drew gear nobody listed

## User impact

A band member deleted the guitar music stand from a concert's gear list. The
3D stage beside the list kept drawing it. They told the band chat they were
disappointed, with a screenshot the operator forwarded.

| | Seen | Expected |
| --- | --- | --- |
| Gear page of the one staged concert, 2026-12-17 | the guitar music stand drawn, with no item in the list | the stand gone with its item |
| Production, the same day | 67 placed items, and `guitar-music-stand` the only stage object without one (measured with `scripts/db-read.sh`) | the stage drawing those 67 and the venue's own objects |

## Causal chain

- The stand stayed on the stage after its item was deleted.
  - The stage model showed every node of `stage-objects.json`, and only the
    layers (`cables`, `musicians`) had a switch.
    - `StageScenery`, the one value the page hands the stage, carried no
      field about which objects the list holds, so the stage could not know.
      - PR #509's spec named an item with no stage object (behaviour 14) and
        never named a stage object with no item.
        - The plot was filled from the whole scene file after the merge, so
          every object had an item and the two views agreed on the day.

## Root cause of occurrence

*Thought the gear list and the scene file name the same objects, actually the
list is edited by members and the scene file is fixed.*

The scene file was the truth for what the stage drew. The list was the truth
for what the band brings. Nothing tied the first to the second.

## Detection failure causes

- **The spec:** it walked one direction of the relation between items and
  objects, from the item side, so no validator row asked what a deleted item
  does to the stage.
- **The seed:** `SEED_GEAR_ITEMS` placed nothing on the stage, so a local run
  or a preview never opened it. PR #509's validators built a full plot by
  hand, which hid the missing direction again. PR #523's validator had to
  patch `window.fetch` to place one item.

## Countermeasure

PR #523. `StageScenery.listedObjects` holds the stage objects the concert's
items stand for. `isObjectDrawn` draws a fixed object always and any other
object only while it is listed, and the stage model applies it on every
`show`. A hidden object is not pickable, because `pick` already skips a node
that is not shown. Verified in the browser on a local concert, and by
`stage-model.adapter.test.ts` (measured, 18 tests).

## Eradication

**Type:** structural impossibility (level 1), with the seed as detection.

**Reference:** `0bffcc0b6` and the commit adding this file.

```diff
 export interface StageScenery {
   readonly selected: StageObject | null;
   readonly litObjects: readonly StageObject[] | null;
+  readonly listedObjects: readonly StageObject[];
```

A scenery cannot be built without saying which objects the list holds, so any
new caller of the stage has to answer the question this defect skipped.
`selectStageScenery` takes the items first for the same reason.

The seed now places two of its four items on the stage, the PA and the
snare, and leaves the other two in the list only. Every local run and preview
opens the stage with a few objects and the venue's, so the hide path is what a
validator sees first.

**Proof it can fail:** planting `return true ||` in `isObjectDrawn` fails
"hides a band object no gear item stands for, and keeps the venue's" in
`stage-model.adapter.test.ts`, 1 failed of 18 (measured on this sweep's
branch, then reverted). Dropping `listedObjects` from a scenery fails `tsc`,
because the field is required (inferred from the type).

**Similar instances:** `rg -n "ObjectLoader\(\)\.parse" apps` lists the
other scenes drawn from a fixed file. There is none besides the stage.
