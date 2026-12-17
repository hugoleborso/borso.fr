# Technical validation — Inventory of PR #523 (follow-up after the 14:20 report)

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-523
- Base: 37f84285bf49c6cc8c12f2a87d48f9109a48d368
- Run at: 2026-12-17T14:35:11Z
- Round: 1
- Reviewed: 68f142152c2216fdf538590a78f7b77e97c4de72
- Touched workspaces: @borso-app/pragma

Scope is `git diff 37f84285b..HEAD`, four commits after the passing 14:20 report. The claims checked are the inventory rows this range adds or edits: 09 and 11 (SHA corrected), 16 (fixed), 17 (merge), 18 (no-op), 19 (fixed). No merge commit sits above the base (`git rev-list --merges` printed nothing). 1 use case routed to /visual-validation; out of scope for this report (row 16 seen on a 375 px phone, the name clear of the Cables button).

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 16 | "the frame starts below the layer buttons" | apps/pragma/site/src/lib/stage-label-placement.core.ts:44,49 | `const FRAME_MARGIN = { side: 2, layerButtons: 56, viewButtons: 58 } as const;` / `top: FRAME_MARGIN.layerButtons,`. The layer group is `absolute top-2 right-2` (ConcertStage.tsx:101) of `min-h-11` chips (chip.variants.ts:23), so 8 + 44 = 52 px, and 56 clears it | PASS |
| A02 | Row 16 | "a pinned name is lowered into it" | apps/pragma/site/src/lib/stage-label-placement.core.ts:84-87 | `const drop = candidate.isPinned ? Math.max(0, frame.top - box.top) : 0;` / `const placed = { ...box, top: box.top + drop, bottom: box.bottom + drop };` / `taken.add(placed);` | PASS |
| A03 | Row 16 | The adapter feeds the frame and draws the placed box | apps/pragma/site/src/lib/stage-scene.adapter.ts:61,66 | `selectLabelFrame(size),` / ``labelElement.style.transform = `translate(${box.left}px, ${box.top}px)`;`` | PASS |
| A04 | Row 19 | "`/visual-validation` step 1 says a sweep names its rows in their own words" | .claude/skills/visual-validation/SKILL.md:46-48 | "A kaizen sweep passes its `inventory.md` and names in `rows_to_check` each row whose screen it changed, with the behaviour to see in the row's own words." | PASS |
| A05 | Rows 09, 11 | "fixed: 0bffcc0b6" (was `b6880d20f`, a branch commit not on `main`) | git show --stat 0bffcc0b6 | `0bffcc0b6 fix(pragma): stage hides gear the list no longer holds (#523)` touches `stage-model.adapter.test.ts` (+13, the test with `listedObjects: ['console']` and `stage-lights` visible) and `stage-draws-listed-gear/spec/spec.md` ("so it hides when its own item is deleted, not when the item it runs to is") | PASS |
| A06 | Row 17 | "merge into agent-browser-cli-quirks: its `find` and `text=` section" | docs/knowledge/agent-browser-cli-quirks.md:405 | `## \`find\` and \`text=\` match the DOM text, while the snapshot shows the screen` | PASS |
| A07 | Row 18 | "no-op: designed, a validator reseeds before signing in" | n/a | Decision only; no code claim | PASS |
| A08 | Row 10 (unchanged), test title | Seed test title now names "two on the stage" | apps/pragma/api/src/__test/test-seed-gear.core.test.ts:12,17 | `it('shows every status, an item held by the signed-in member, and two on the stage', …` / `expect(SEED_GEAR_ITEMS.filter((item) => item.stageObject).length).toBe(2);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the four changed `.ts` files | exit 0, no output | PASS |
| B02 | No abbreviations / 1-letter locals | read stage-label-placement.core.ts in full | `drop`, `placed`, `layerButtons` carry intent; none found | PASS |
| B03 | Magic numbers named | read in full | `56` lives in `FRAME_MARGIN.layerButtons`; `0` in `Math.max(0, …)` is the floor of a non-negative shift | PASS |
| B04 | No `any`, assertions only `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` | none found | PASS |
| B05 | `noUncheckedIndexedAccess` | read changed lines | no index access added | PASS |
| B06 | `useEffect` smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B07 | Standards: "a test name states the behaviour and the condition" (10-testing) and "each test named under a rule asserts that rule" (01-naming) | read the three renamed or added test titles | stage-label-placement.core.test.ts:80 "lowers a pinned label the top edge would cut, under the layer buttons" asserts `{ ...BOX, top: 0, bottom: 10 }`; :21 asserts `top: 56`; stage-interaction.core.test.ts:130 asserts `isOverheadShown(2.65, false)` false | PASS |
| B08 | Standards: a `select…` returns what its verb says (01-naming) | read `selectLabelFrame` | returns a `LabelBox` derived from the size, no side effect | PASS |
| B09 | Standards: comment documents what code cannot say (01-naming) | read diff | no comment added | PASS |
| B10 | Standards: remaining reviewer bullets (02 to 14) | read in full | no route, form, mutation, effect, styling, i18n key, DB write, pre-commit check or disable comment in the diff | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 37f84285bf49c6cc8c12f2a87d48f9109a48d368 --coverage --reporter=verbose` | 0; 8 files, 105 tests, incl. `src/lib/stage-label-placement.core.test.ts`, `src/lib/stage-interaction.core.test.ts`, `src/__test/test-seed-gear.core.test.ts`; coverage 100% | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 37f84285bf49c6cc8c12f2a87d48f9109a48d368 --reporter=verbose` | 0, "No test files found": the only `api/` change is a `.core.test.ts` title, which back-e2e excludes | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 37f84285bf49c6cc8c12f2a87d48f9109a48d368 apps/pragma` | 0; 224 mutants, 224 killed, 0 survived (stage-label-placement.core.ts 91/91) | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | 65 files, none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 16: the label frame starts below the layer buttons | `it('keeps clear of the edges, the layer buttons and the view buttons'` at apps/pragma/site/src/lib/stage-label-placement.core.test.ts:21; fails on `top: 56,` (:24) | PASS |
| D02 | Row 16: a pinned name the top edge cuts is lowered into the frame | `it('lowers a pinned label the top edge would cut, under the layer buttons'` at stage-label-placement.core.test.ts:80; fails on `toEqual([{ ...BOX, top: 0, bottom: 10 }])` (:81-83), y 15 puts the box at top -4 | PASS |
| D03 | Row 16: a pinned name not cut keeps its place | `it('keeps a pinned label over another one'` at stage-label-placement.core.test.ts:76; `toEqual([BOX, BOX])` (:77) fails if a pinned label moved without cause | PASS |
| D04 | Row 19: skill text | structural: the sentence at .claude/skills/visual-validation/SKILL.md:46-48 is the deliverable; no code to test | PASS |
| D05 | Rows 09, 11, 17, 18 | structural: Decision cells only (SHA correction, merge, no-op), checked in A05 to A07 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Any write path or module state | `git diff 37f84285b...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints 0 files; `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on stage-label-placement.core.ts finds nothing; `taken` is a per-call `Set` (:74) | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- Row 16 lowers a pinned name only at the top edge. A pinned object near the bottom of a 375 px stage still gets a box past `frame.bottom`, which `isBoxWithin` refuses and `isPinned` then overrides (:83), so its name can sit over the view buttons. Is that case reachable from any of the seeded views, and does the operator want it handled in the same sweep?
- With `frame.top` at 56 across the full width, an unpinned name in the top-left corner, where no layer button sits, is now hidden too. Is the loss of those names on the left half acceptable, or should the frame carve out only the right-hand button group?
- In `placeLabels`, `candidate.isPinned ? … : 0` (:84) never decides anything: an unpinned label reaching that line is free, so `box.top >= frame.top` and the `Math.max` already yields 0. Stryker reported no survivor for it; is the guard kept as documentation on purpose?

## Verdict: PASS
