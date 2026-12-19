# Technical validation — Inventory of PR #523

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-523
- Base: 0bffcc0b645197d57ebee046b75e64a72a45d74b
- Run at: 2026-12-17T14:30:41Z
- Round: 1
- Reviewed: 37f84285bf49c6cc8c12f2a87d48f9109a48d368
- Touched workspaces: @borso-app/pragma (api, site), plus docs and `.claude/skills/`

Category A checks each `fixed:` and `dantotsu:` decision of the inventory, and the `merge into` and `knowledge:` decisions that name a change on this branch. Rows 02, 12 and 14 are `no-op` and row 03 merges into an existing dantotsu with no change, so they get no row. Rows 04, 06, 09 and 11 were fixed in `0bffcc0b6` (the base, PR #523's squash), so their rows check the base still holds the claim. No merge commit sits above the base (`git rev-list --merges` printed nothing). 0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | row 01 | dantotsu `the-stage-drew-gear-nobody-listed` written, with a countermeasure that hides an object no item lists | docs/dantotsus/the-stage-drew-gear-nobody-listed.md; apps/pragma/site/src/lib/stage-interaction.core.ts:112-116 | `export function isObjectDrawn(` … `return isFixedStageObject(stageObject) \|\| listedObjects.includes(stageObject);` | PASS |
| A02 | row 01, *Proof it can fail* | planting `return true \|\|` in `isObjectDrawn` fails 1 of 18 in `stage-model.adapter.test.ts` | apps/pragma/site/src/lib/stage-model.adapter.test.ts:90 | probe run this session: `× hides a band object no gear item stands for, and keeps the venue's` … `Tests 1 failed \| 17 passed (18)`; file restored | PASS |
| A03 | row 01, *Similar instances* | `rg -n "ObjectLoader\(\)\.parse" apps` lists the stage only | apps/pragma/site/src/lib/stage-model.adapter.ts:150 | one match: `const root: Object3D = new ObjectLoader().parse(stageObjects, requestRender);` | PASS |
| A04 | row 04 / 05 | `pairStageObjects` in `stage-interaction.core.ts` | apps/pragma/site/src/lib/stage-interaction.core.ts:126; stage-model.adapter.ts:159 | `const stageNodes = pairStageObjects([...root.children, ...cableGroup.children]);` | PASS |
| A05 | row 06 | lint clean after the `items` rename and the unused import | changed site files | `pnpm exec oxlint --type-aware` on the six changed sources exits 0 (B02) | PASS |
| A06 | row 07 | `visual-validation/template.md` carries the reset line and the guard rule | .claude/skills/visual-validation/template.md:33-34 | `Your worktree starts on main, not on this session's branch {{branch}}. Before you read or change anything, run \`git reset --hard {{branch}}\` in it.` (same text as technical-validation/template.md:46) | PASS |
| A07 | row 08 | knowledge entry for the empty WebGL recording, triggered on `record stop` and the encoder message | docs/knowledge/agent-browser-cli-quirks.md:10,14,496-502 | `- '\brecord\s+stop\b'` … `- 'encoder fell more than'` … `## \`record stop\` on a WebGL canvas leaves an empty file` | PASS |
| A08 | row 09 | a stage-model test with only the console listed keeps the stage lights drawn | apps/pragma/site/src/lib/stage-model.adapter.test.ts:91,97 | `model.show({ ...SCENERY, listedObjects: ['console'] });` … `expect(model.root.getObjectByName('stage-lights')?.visible).toBe(true);` | PASS |
| A09 | row 09, 11 | cited commit `b6880d20f` | inventory.md rows 09 and 11 | `git merge-base --is-ancestor b6880d20f 0bffcc0b6` exits 1; `git branch -a --contains b6880d20f` lists only `claude/gracious-davinci-psscz4`. The change landed via the squash `0bffcc0b6`, so once that branch is deleted `git show b6880d20f` fails for a reader of the inventory | FAIL (non-blocking) |
| A10 | row 10 | the seed places two items on the stage and keeps two in the list only | apps/pragma/api/src/__test/test-seed-gear.core.ts:13,15; test-seed-gear.service.ts:16 | `{ label: 'Sono', … stageObject: 'left-speaker' },` … `{ label: 'Caisse claire', … stageObject: 'snare-drum' },` … `stageObject: item.stageObject ?? null,` | PASS |
| A11 | row 11 | the spec says a cable hides with its own item | docs/features/pragma/stage-draws-listed-gear/spec/spec.md:18 | `A cable is a stage object with its own gear item, so it hides when its own item is deleted, not when the item it runs to is.` | PASS |
| A12 | row 13 | `/open-pr` says a row a test closed after the report goes under *What was checked* | .claude/skills/open-pr/SKILL.md:18 | `A row a test closed after the report is no gap: name it and its test under *What was checked*.` | PASS |
| A13 | row 15 | the seed field is optional | apps/pragma/api/src/__test/test-seed-gear.core.ts:8 | `readonly stageObject?: StageObject;` | PASS |
| A14 | row 15 | `isOverhead` gave way to three's `getObjectsByProperty`, with the same nodes hidden | apps/pragma/site/src/lib/stage-interaction.core.ts:129; stage-model.adapter.ts:164 | `export const OVERHEAD_NAMES = ['beam', 'stage-lights'] as const;` … `const overhead = OVERHEAD_NAMES.flatMap((name) => root.getObjectsByProperty('name', name));` (three 0.187.0 `getObjectsByProperty` walks self and every descendant, as `traverse` did) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | No abbreviations / 1-letter locals | read the six changed sources | none found | PASS |
| B02 | Lint clean | `pnpm exec oxlint --type-aware` on the six changed `.ts` files | exit 0, no output | PASS |
| B03 | knip | `pnpm exec knip --workspace apps/pragma` | exit 0, no output; the new `OVERHEAD_NAMES` export is used at stage-model.adapter.ts:38 | PASS |
| B04 | Magic numbers and strings named | read in full | `'left-speaker'` and `'snare-drum'` are typed `StageObject` fixture values; `OVERHEAD_NAMES` is named | PASS |
| B05 | Assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'`, `grep -nE ' as [A-Za-z{]'` | no `any`; the only hit is the string `'hides it from an eye as high as it is'`; `as const` at stage-interaction.core.ts:129 | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | no new index access; existing `SEED_MEMBERS[0]?.firstName` guarded | PASS |
| B07 | `useEffect` | `grep -nE '\buseEffect\('` | none in changed files | PASS |
| B08 | Standards checklist (10-testing.md:225): "a test name states the behaviour and the condition"; (01-naming.md:339): "each test named under a rule asserts that rule" | read in full | `it('shows every status, and one item held by the member a preview signs in as', …)` at apps/pragma/api/src/__test/test-seed-gear.core.test.ts:13 now also asserts `expect(SEED_GEAR_ITEMS.filter((item) => item.stageObject).length).toBe(2);` (line 17), which the title does not name. A reader looking for the test that holds "the seed places two items on the stage" finds no title for it. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B09 | Standards checklist (01-naming.md:347): comments say what code cannot | read in full | no comment added | PASS |
| B10 | Standards checklist, remaining bullets (derived types, Zod at the boundary, transactions, rate limits, routes, styling, i18n, gates) | read in full | no changed file is in their scope: the diff touches a test seed, a pure core and a three.js adapter | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 0bffcc0b645197d57ebee046b75e64a72a45d74b --coverage --reporter=verbose` | 0; 12 files, 133 tests, including `api/src/__test/test-seed-gear.core.test.ts`, `site/src/lib/stage-interaction.core.test.ts`, `site/src/lib/stage-model.adapter.test.ts` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 0bffcc0b645197d57ebee046b75e64a72a45d74b --reporter=verbose` | 0; 53 files, 585 tests, including `api/src/__test/test-seed.controller.test.ts` | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 0bffcc0b645197d57ebee046b75e64a72a45d74b apps/pragma` | 0; 202 killed, 0 survived across `test-seed-gear.core.ts`, `stage-interaction.core.ts`, `stage-model.adapter.ts` | PASS |
| C04 | @borso-app/pragma | `*.utils.ts` sibling tests | no `*.utils.ts` changed; the core run picked up `site/src/lib/design-tokens.utils.test.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A band object no item lists is hidden, a venue object stays (row 01) | `it("hides a band object no gear item stands for, and keeps the venue's")` at apps/pragma/site/src/lib/stage-model.adapter.test.ts:90; fails on the planted defect: `expect(model.root.getObjectByName('guitar-music-stand')?.visible).toBe(false);` (line 93) | PASS |
| D02 | A hidden object is not pickable (row 01) | same test, line 98: `expect(model.pick(aimAt(model, 'guitar-music-stand'))).not.toBe('guitar-music-stand');` | PASS |
| D03 | Stage lights stay drawn with only the console listed (row 09) | same test, line 97: `expect(model.root.getObjectByName('stage-lights')?.visible).toBe(true);` | PASS |
| D04 | The overhead nodes (beam, lights) still hide from a high eye after the `getObjectsByProperty` change (row 15) | `it('clears the beam for an eye above it')` at stage-model.adapter.test.ts:107, `expect(model.root.getObjectByName('stage-lights')?.visible).toBe(false);` (line 109); `it('keeps the lights drawn from above while they are selected')` line 145, `expect(model.root.getObjectByName('beam')?.visible).toBe(false);`; mutation run kills all 69 mutants of the adapter | PASS |
| D05 | The seed fixture holds two staged items (row 10) | `it('shows every status, and one item held by the member a preview signs in as')` at apps/pragma/api/src/__test/test-seed-gear.core.test.ts:13, `expect(SEED_GEAR_ITEMS.filter((item) => item.stageObject).length).toBe(2);` (line 17) | PASS |
| D06 | The seeded concert in the database holds those two staged items (row 10) | (none found). Probe this session: deleting `stageObject: item.stageObject ?? null,` from apps/pragma/api/src/__test/test-seed-gear.service.ts:16 leaves every seeded gear row with `stage_object` null, so no local run or preview opens the stage, and `api/src/__test/test-seed.controller.test.ts` still passes 15 of 15. The code is right today, and it is a test-only seed helper, so nothing ships broken | FAIL (non-blocking) |
| D07 | Row 07, 08, 13 (skill and knowledge prose) | **structural:** prose with no behaviour; checked in A06, A07, A12 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `seedConcertGear` → `createGearItem` (apps/pragma/api/src/__test/test-seed-gear.service.ts:12) | Check-then-write | The diff adds `stageObject` to a test seed that awaits each item in turn in one request (`for (const item of SEED_GEAR_ITEMS) { const outcome = await createGearItem(…` ). No rule on `stage_object` exists to race: migration 0036 adds it as plain `text`, with no index. `createGearItem` itself is unchanged | PASS |
| E02 | Module-level state | Per-process state | `OVERHEAD_NAMES` (stage-interaction.core.ts:129) replaces a module-level `Set` with a `readonly` tuple in the site bundle; no `let`, `Map` or `Set` added to `api/` | PASS |
| E03 | Concurrent proof | Rule held by a key | no rule held by a key in this diff | PASS |

## Blocking findings

- none

## Non-blocking findings

- A09 — inventory rows 09 and 11 cite `b6880d20f`, which only the PR branch holds; cite `0bffcc0b6`, the squash on main.
- B08 — the seed test's title does not name the new "two items on the stage" assertion; split it into its own `it` or extend the title.
- D06 — no e2e test asserts the seeded concert's gear rows carry a stage object; dropping the service line leaves every test green.

## Notes

- docs/dantotsus/the-stage-drew-gear-nobody-listed.md, the *Eradication* paragraph beginning "The seed now places two of its four items" is one unwrapped line among hand-wrapped prose. Is that intended?
- The describe renamed to `isOverheadShown` at stage-interaction.core.test.ts:129 keeps the title `'hides it from an eye as high as it is'`, whose "it" referred to the removed `isOverhead` subject. Should it name the overhead object?

## Verdict: PASS
