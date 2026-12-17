# Technical validation — Channels tab on its own, with a text export

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/quirky-allen-ltmsgr
- Base: bf2d99c1584700759111eee9dfdcff097e86bbdb
- Run at: 2026-12-17T18:45:46Z
- Round: 1
- Reviewed: a8ae71e28fbeca78e15b5482fd84e7ad9efe530f
- Touched workspaces: @borso-app/pragma (site only)

The diff `bf2d99c15...HEAD` is one commit (`a8ae71e28`). It changes `apps/pragma/site/src/lib/stage-scene.adapter.ts` (a guard in `fitHost`), its test, and Behaviour 5 of the spec. It also adds the earlier technical and visual validation reports and one kaizen line. No merge commit sits above the base. The spec is in short form (Behaviours, Out of scope). Behaviours 1, 2, 3, 6, 7 and 8 have no code in this diff; they were validated at `bf2d99c15` in `technical-validation-2026-12-17-1833.md` and get no row here. Behaviour 4 gets a row because the guard changes the aspect its flight reads.

0 use cases routed to /visual-validation in this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5 (amended in `a8ae71e28`) | "The stage stays loaded, and keeps its last size, while the **Channels** tab shows" | apps/pragma/site/src/lib/stage-scene.adapter.ts:102-107; apps/pragma/site/src/components/organisms/GearStageBoard.tsx:174 | `const isHostShown = Math.min(host.clientWidth, host.clientHeight) > 0;` / `if (!isHostShown) return;` / `renderer.setSize(host.clientWidth, host.clientHeight);`. The stage wrapper is `hidden={!isStageShown}`, so its host measures 0 by 0 on the Channels tab and the resize is skipped | PASS |
| A02 | Behaviour 4 | "A tap on a channel opens the **Gear** tab with the source's card and flies the camera to it" | apps/pragma/site/src/lib/stage-scene.adapter.ts:132-136 | `const sight = model.findSight(String(visited), stageCamera.camera.aspect);` / `if (sight !== null) stageCamera.flyTo(sight);`. With the guard, `camera.aspect` is the last shown aspect, not `selectAspect(0, 0)`, when `show` runs before the host is measured again | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/lib/stage-scene.adapter.ts apps/pragma/site/src/lib/stage-scene.adapter.test.ts` | no output, exit 0 | PASS |
| B02 | No abbreviations / 1-letter locals; names say the result | read the diff | `isHostShown`, `hostSize`, `refit`; no single-letter local | PASS |
| B03 | Magic numbers and strings are named | read the diff | the only literal is `> 0` (an emptiness test); test sizes `400, 200` are local fixtures beside `WIDTH`/`HEIGHT` | PASS |
| B04 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas [A-Z{]'` on both files | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read the diff | `renderer.render.mock.lastCall?.[1]` guards the access with `?.` (test file) | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on the changed source | none found | PASS |
| B07 | Standards checklist (01-naming): "a boolean name is not negated" | read stage-scene.adapter.ts in full | `isHostShown` is positive; the negation sits in `if (!isHostShown)` | PASS |
| B08 | Standards checklist (01-naming): "a comment documents something the code cannot say" | read stage-scene.adapter.ts in full | the diff adds no comment | PASS |
| B09 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read the test diff | `it('keeps its last size while its host is hidden, so a flight still frames its object')` at stage-scene.adapter.test.ts:125 | PASS |
| B10 | Standards checklist (01-naming): "each test named under a rule asserts that rule" | read the test body | asserts `setSize` not called with `(0, 0)`, the aspect `WIDTH / HEIGHT` on the next render, then `setSize(400, 200)` once the host shows again; matches its name | PASS |
| B11 | Blueprint marker | read stage-scene.adapter.ts:70 | `// @FollowsBlueprint adapter-external-service` unchanged; no new file | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed bf2d99c1584700759111eee9dfdcff097e86bbdb --coverage --reporter=verbose` | 0; 5 files, 64 tests, including `site/src/lib/stage-scene.adapter.test.ts` (new test `keeps its last size while its host is hidden, so a flight still frames its object` passes), `stage-bridge.adapter.test.ts`, `SessionGearPage.test.tsx`, `App.test.tsx`; coverage 100% statements, branches, functions, lines | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh bf2d99c1584700759111eee9dfdcff097e86bbdb apps/pragma` | 1. Score 98.61, 71 killed, 1 survived: `site/src/lib/stage-scene.adapter.ts:103:25` `Math.min(host.clientWidth, host.clientHeight) > 0` → `Math.max(...)`. Failing case: a host 400 wide and 0 tall → the code under test skips the resize, the mutant calls `renderer.setSize(400, 0)` and sets the camera aspect to `selectAspect(400, 0)` = 400, and no test notices. Fix size: one line in the test (`hostSize = { width: 400, height: 0 }; refit(); expect(renderer.setSize).not.toHaveBeenCalledWith(400, 0);`) | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | no `*.utils.ts` in the diff; unchanged from the earlier report | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B5: the stage keeps its last size while hidden | `it('keeps its last size while its host is hidden, so a flight still frames its object')` at apps/pragma/site/src/lib/stage-scene.adapter.test.ts:125; assertion `expect(renderer.setSize).not.toHaveBeenCalledWith(0, 0);` (:128) fails when the guard is removed (mutation run: the conditional mutants were killed) | PASS |
| D02 | B5: going back to Gear sizes the stage to its host again | same test; `expect(renderer.setSize).toHaveBeenLastCalledWith(400, 200);` (:134) | PASS |
| D03 | B4: a flight started while the stage is hidden frames with the last shown aspect | same test; `expect(renderer.render.mock.lastCall?.[1]).toMatchObject({ aspect: WIDTH / HEIGHT });` (:131) after `stage.show({ ...SCENERY, selected: 'console' })` on a 0 by 0 host | PASS |
| D04 | B5: a host with one side at 0 is treated as hidden (the guard's `Math.min`) | (none found); the Math.max mutant survives, see C03 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep shared state? | `git diff bf2d99c15...HEAD` touches no `*.service.ts`, `*.repository.ts` or `*.controller.ts`; `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on stage-scene.adapter.ts finds nothing. The new `isHostShown` is a local of `fitHost` | PASS |

## Blocking findings

- C03 — mutation survivor at stage-scene.adapter.ts:103 (`Math.min` → `Math.max`): no test hides one side of the host only, so CI's mutation gate fails.
- D04 — same gap seen from the spec: a 400 by 0 host would be resized by the mutant and nothing asserts it is not.

## Non-blocking findings

- none

## Notes

- Behaviours 1, 2, 3, 6, 7 and 8 were not re-read here because this diff holds no code for them. Their rows are in `technical-validation-2026-12-17-1833.md`, reviewed at `bf2d99c15`.
- The guard also covers a scene opened while its host is already hidden (the scene loads lazily, so the user can reach Channels first). The renderer then keeps three's default canvas size until the ResizeObserver fires on return to Gear. Is the first frame on return drawn before that observer fires? No failing case was observed; /visual-validation already ran.
- C03 and D04 are one defect, fixed by one test line.

## Verdict: FAIL
