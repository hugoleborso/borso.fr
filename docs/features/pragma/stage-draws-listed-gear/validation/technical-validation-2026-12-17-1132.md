# Technical validation — The stage draws only the gear the list holds

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change, no plan by design)
- Branch: claude/gracious-davinci-psscz4
- Base: a769db7a381e9bbecc3f83093cf9601a57eb20b9
- Run at: 2026-12-17T11:37:59Z
- Round: 1
- Reviewed: 46d6e48af754f5e68501ea699e6954fe3970f2bc
- Touched workspaces: @borso-app/pragma (site only)

The spec is in the short form plus *Problem* and *Acceptance*. Category A and D rows come from its *Behaviour* bullets and *Acceptance* bullets, with files taken from the diff. *Out of scope* holds no behaviour, so it gets no row. No merge commit sits above the base (`git rev-list --merges` printed nothing).

1 use case routed to /visual-validation; out of scope for this report. It is the browser half of Behaviour 1 and Acceptance 3: deleting an item on a seeded concert removes its object from the canvas without a reload.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | A non-fixed stage object is drawn only while a gear item of the concert stands for it | apps/pragma/site/src/lib/stage-interaction.core.ts:112-117 | `export function isObjectDrawn(stageObject, { listedObjects }) … return isFixedStageObject(stageObject) \|\| listedObjects.includes(stageObject);` | PASS |
| A02 | Behaviour 1 | The listed objects come from the concert's gear items | apps/pragma/site/src/routes/sessions/gear-stage.core.ts:176 | `listedObjects: items.flatMap((item) => (item.stageObject === null ? [] : [item.stageObject])),` fed by `scenery={selectStageScenery(items, focus, layers)}` at GearStageBoard.tsx:144, where `items` is the full prop list, not the filtered `rows` (GearStageBoard.tsx:51, 74) | PASS |
| A03 | Behaviour 1 | Deleting hides and adding back shows again, without a reload | apps/pragma/site/src/lib/stage-model.adapter.ts:186; ConcertStage.tsx:59-63 | `for (const [name, object] of stageNodes) object.visible = isObjectDrawn(name, scenery);` runs on every `show`, which `ConcertStage` calls whenever `scenery` changes (`[bridge, scenery]`). Visibility is assigned both ways on each call, so a re-added item shows again | PASS |
| A04 | Behaviour 1 | Every stage object of the model is reached by the visibility pass | apps/pragma/site/src/lib/stage-model.adapter.ts:159 | `const stageNodes = pairStageObjects([...root.children, ...cableGroup.children]);`. Probe over `site/src/assets/stage-objects.json` and `stage-cables.json`: the 49 root children plus 19 cables cover all 68 names of `STAGE_OBJECTS`, none nested deeper | PASS |
| A05 | Behaviour 2 | A fixed stage object stays drawn whatever the list holds | apps/pragma/domain/stage-plot.core.ts:1-5, 99-101 | `FIXED_STAGE_OBJECTS = ['left-wall-socket', 'right-wall-socket', 'stage-lights']`; `isFixedStageObject` short-circuits `isObjectDrawn` | PASS |
| A06 | Behaviour 3 | A hidden object cannot be tapped | apps/pragma/site/src/lib/stage-model.adapter.ts:196-197 | `const pickable = [...objects.values()].filter(isNodeShown);`. `objects` is built from the same `stageNodes` whose `visible` the pass sets | PASS |
| A07 | Behaviour 3 | Its cable is hidden like any other object | apps/pragma/site/src/lib/stage-model.adapter.ts:159, 186 | Cables are stage objects (`'cable-3'` etc. in `STAGE_OBJECTS`, stage-plot.core.ts:54-63), and the cable group's children are in `stageNodes`, so a cable follows the same rule as any other object | PASS |
| A08 | Behaviour 4 | Today this hides the guitar music stand on the production concert and nothing else | n/a (data claim) | Measured this session with `APP=pragma scripts/db-read.sh`: one session (`ef218f10-…`) has 67 placed items. Set difference against `STAGE_OBJECTS` leaves only `guitar-music-stand` without an item | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 9 changed files under `apps/pragma/site/src` | no output, exit 0 | PASS |
| B02 | No abbreviations / 1-letter locals; names describe the result | read in full | `isObjectDrawn`, `pairStageObjects`, `stageNodes`, `listedObjects`; no single-letter local. `pair…` is outside the verb table but not banned, and returns the pairs it names | PASS |
| B03 | Magic numbers and strings are named constants | read in full | none introduced; the fixed set is the existing `FIXED_STAGE_OBJECTS` | PASS |
| B04 | Type assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` on changed sources | none found. `new Map<string, Object3D>(stageNodes)` at stage-model.adapter.ts:160 is a type argument, not an assertion | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | no indexed access added; `pairStageObjects` iterates with `for … of` | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on GearStageBoard.tsx | none found | PASS |
| B07 | Standards checklist (01-naming): verb table, `select…` returns what its verb says | read in full | `selectStageScenery` (gear-stage.core.ts:167) still returns the scenery its rule chooses; `isObjectDrawn` returns a boolean | PASS |
| B08 | Standards checklist (01-naming): a `VOCABULARY.md` definition is still true | read `apps/pragma/VOCABULARY.md` "Stage" and "Stage object" | "One thing the **stage** draws and a tap selects … A **gear item** names the one it stands for." Still true; no folder touched has an `INVARIANTS.md` | PASS |
| B09 | Standards checklist (02-purity): `.core.ts` vs `.utils.ts` choice, no site rule restating an API rule | read in full | the new rule lives in `stage-interaction.core.ts`, a band term ("drawn", "stage object"); the API holds no such rule | PASS |
| B10 | Standards checklist (10-testing): a test name states the behaviour and the condition | read the new tests | "draws a band object only while a gear item stands for it", "always draws what belongs to the venue", "hides a band object no gear item stands for, and keeps the venue's", "lists the stage objects the gear items stand for" | PASS |
| B11 | Standards checklist (05, 08, 09, 03, 04, 06, 11, 12, 14) | read in full | no route, style, i18n key, schema, API, query, database, disable comment or pre-commit check changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed a769db7a381e9bbecc3f83093cf9601a57eb20b9 --coverage --reporter=verbose` | 0 (11 files, 156 tests; includes `stage-interaction.core.test.ts`, `stage-model.adapter.test.ts`, `gear-stage.core.test.ts`, `stage-bridge.adapter.test.ts`, `stage-scene.adapter.test.ts`) | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh a769db7a381e9bbecc3f83093cf9601a57eb20b9 apps/pragma` | 0 (430 mutants killed, 0 survived, score 100 on all five gated files) | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `find apps/pragma -name '*.utils.ts'` printed no missing test | PASS |
| C05 | lockfile | `pnpm-lock.yaml` / catalog changed | not changed | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: a non-fixed object is not drawn without an item | `it('draws a band object only while a gear item stands for it')` at apps/pragma/site/src/lib/stage-interaction.core.test.ts:187; `expect(isObjectDrawn('guitar-music-stand', SCENERY)).toBe(false);` (line 188, `SCENERY.listedObjects` is `[]`) | PASS |
| D02 | Behaviour 1: it is drawn while an item stands for it | same test, line 189: `expect(isObjectDrawn('guitar-music-stand', { listedObjects: ['guitar-music-stand'] })).toBe(true)` | PASS |
| D03 | Behaviour 1: the model hides the object when its item is gone | `it("hides a band object no gear item stands for, and keeps the venue's")` at apps/pragma/site/src/lib/stage-model.adapter.test.ts:90; `expect(model.root.getObjectByName('guitar-music-stand')?.visible).toBe(false);` (line 93) | PASS |
| D04 | Behaviour 1: adding the item back shows it again, without a reload | **structural:** stage-model.adapter.ts:186 assigns `object.visible = isObjectDrawn(name, scenery)` on every `show`, true or false, and `ConcertStage.tsx:61-63` calls `bridge.show(scenery)` on each new scenery; the `visible === true` side is asserted for `console` at stage-model.adapter.test.ts:95. The browser run is routed to /visual-validation | PASS |
| D05 | Behaviour 2: a fixed object stays drawn whatever the list holds | `it('always draws what belongs to the venue')` at stage-interaction.core.test.ts:194; `expect(isObjectDrawn('left-wall-socket', SCENERY)).toBe(true);` (line 195, empty list); and stage-model.adapter.test.ts:96 `expect(model.root.getObjectByName('left-wall-socket')?.visible).toBe(true);` with `listedObjects: ['console']` | PASS |
| D06 | Behaviour 3: a hidden object cannot be tapped | stage-model.adapter.test.ts:97 `expect(model.pick(aimAt(model, 'guitar-music-stand'))).not.toBe('guitar-music-stand');`. A probe test this session (deleted) showed the same ray picks `'guitar-music-stand'` when it is listed, so the assertion would fail if hidden objects stayed pickable | PASS |
| D07 | Behaviour 3: its cable is hidden like any other object | stage-model.adapter.test.ts:94 `expect(model.root.getObjectByName('cable-3')?.visible).toBe(false);` with `listedObjects: ['console']` | PASS |
| D08 | Behaviour 4: hides the guitar music stand on production and nothing else | **structural:** a data claim no test can assert; measured on production this session (row A08) | PASS |
| D09 | Acceptance 2: the scenery lists the stage objects of the items it is given | `it('lists the stage objects the gear items stand for')` at apps/pragma/site/src/routes/sessions/gear-stage.core.test.ts:194; `expect(selectStageScenery(standAndLoose, NO_FOCUS, layers).listedObjects).toEqual(['guitar-stand'])` (lines 196-198), an item with no stage object left out | PASS |
| D10 | `pairStageObjects` keeps only stage-object nodes, under their name | `it('keeps the nodes named after a stage object, under that name')` at stage-interaction.core.test.ts:200; `expect(pairStageObjects([{ name: 'beam' }, console])).toEqual([['console', console]]);` (line 202) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Writes or kept state | `git diff <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` is empty (0 lines); `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed sources matched nothing. The change is a pure render-side derivation in the site | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- Behaviour 3 reads "its cable is hidden like any other object". The code hides a cable only when no item stands for that cable itself. Deleting the item of `lead-voice-mic` while the item of `cable-3` remains hides the mic and leaves `cable-3` drawn, running to an empty spot. Is that the intended reading, or should a cable also hide when the object it serves is hidden? On production today the question is moot, since every cable has an item.

## Verdict: PASS
