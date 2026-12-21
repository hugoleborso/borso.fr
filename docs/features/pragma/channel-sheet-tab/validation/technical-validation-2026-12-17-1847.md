# Technical validation — Channels tab on its own, with a text export

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1, passed as `none`)
- Branch: claude/quirky-allen-ltmsgr
- Base: bf2d99c1584700759111eee9dfdcff097e86bbdb
- Run at: 2026-12-17T18:49:00Z
- Round: 2
- Reviewed: fd7e50800979ba45e59dd5893ad00390e4ecf725
- Touched workspaces: @borso-app/pragma (site test only)

Round 2 reads `git diff a8ae71e28fbeca78e15b5482fd84e7ad9efe530f..HEAD`. It holds two commits. `adebe4c86` changes one test in `apps/pragma/site/src/lib/stage-scene.adapter.test.ts`. `fd7e50800` adds the round-1 technical report and a visual validation report, both documents. No source file changed, and the fix carries no new scope. No commit message dismisses a round-1 finding. Round 1 had no non-blocking finding.

0 use cases routed to /visual-validation in this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 5 | "The stage stays loaded, and keeps its last size, while the **Channels** tab shows" | apps/pragma/site/src/lib/stage-scene.adapter.ts (unchanged since round 1) | `git diff a8ae71e28..HEAD -- apps/` touches only the test file; the guard read in round 1 row A01 stands | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03 (mutant `Math.min` → `Math.max` at stage-scene.adapter.ts:103 survived) | `adebe4c86` apps/pragma/site/src/lib/stage-scene.adapter.test.ts:128-130: `hostSize = { width: 400, height: 0 };` / `refit();` / `expect(renderer.setSize).toHaveBeenLastCalledWith(WIDTH, HEIGHT);`. `scripts/mutate-changed.sh bf2d99c1584700759111eee9dfdcff097e86bbdb apps/pragma` exits 0: 72 killed, 0 survived, score 100.00 | PASS |
| R02 | D04 (no test treats a host with one side at 0 as hidden) | `adebe4c86`, same lines. A 400 by 0 host now must leave the last `setSize` at `(800, 500)`; the Math.max mutant calls `setSize(400, 0)` and fails it. The replaced assertion `not.toHaveBeenCalledWith(0, 0)` is subsumed, since removing the guard makes the last call `(400, 0)` too | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/lib/stage-scene.adapter.test.ts` | no output, exit 0 | PASS |
| B02 | No abbreviations / 1-letter locals; no `any`; no assertions | read the 3-line test diff | `hostSize`, `refit`, `WIDTH`, `HEIGHT`; none found | PASS |
| B03 | Standards checklist (01-naming): "each test named under a rule asserts that rule" | read the test at :125-137 | name `keeps its last size while its host is hidden, so a flight still frames its object`; the new lines assert the last size holds for a half-hidden host, inside that rule | PASS |
| B04 | Magic numbers named | read the diff | `400, 0` is a local fixture beside the named `WIDTH`/`HEIGHT`, as in round 1 B03 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed a8ae71e28fbeca78e15b5482fd84e7ad9efe530f --coverage --reporter=verbose` | 0; 1 file `site/src/lib/stage-scene.adapter.test.ts`, 11 tests passed, including `keeps its last size while its host is hidden, so a flight still frames its object`. Coverage reports 0/0 because no source file changed since the reviewed SHA | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh bf2d99c1584700759111eee9dfdcff097e86bbdb apps/pragma` | 0; `stage-scene.adapter.ts` 72 killed, 0 survived, 100.00 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B5: a host with one side at 0 is treated as hidden | `it('keeps its last size while its host is hidden, so a flight still frames its object')` at apps/pragma/site/src/lib/stage-scene.adapter.test.ts:125; assertion `expect(renderer.setSize).toHaveBeenLastCalledWith(WIDTH, HEIGHT);` (:130) after `hostSize = { width: 400, height: 0 }; refit();` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep shared state? | `git diff a8ae71e28..HEAD --name-status` lists one test file and two reports; no `*.service.ts`, `*.repository.ts`, `*.controller.ts` or module-level state | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- The round-1 note about the first frame drawn on return to Gear, before the ResizeObserver fires, stays a question with no failing case. The visual recheck added in `fd7e50800` reports the channel tap passing.

## Verdict: PASS
