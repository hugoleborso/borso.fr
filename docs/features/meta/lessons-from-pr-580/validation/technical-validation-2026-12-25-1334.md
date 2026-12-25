# Technical validation — Lessons from PR #580

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-580
- Base: 6f46ed53666dacda116a4358ca97595bf7365465
- Run at: 2026-12-25T13:52:00Z
- Round: 2
- Reviewed: fa163bdda1733ce9518493f556da205264d8b51b
- Touched workspaces: @borso-app/archipel, repository root (`scripts/`)

All six findings of round 1 are fixed. Each of the three blocking ones now has a test that fails when its behaviour is broken, checked by mutation. This round reads only `262ffd9a2d94ea88050169682f88732594823c03..HEAD`. The rows for spec behaviours 1 to 7 stand in [round 1](technical-validation-2026-12-25-1256.md). The fix commit adds behaviour 8 and extends behaviour 6 to `OscillatorNode`, so those two have rows in A and D. No commit message dismisses a finding. 0 use cases routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 6 | `OscillatorNode` is refused as `createOscillator` is | scripts/hooks/checks/no-hand-drawn-art.core.ts:8 | `const SYNTHESISED_SOUND = /\b(?:createOscillator\|OscillatorNode)\b/u;` | PASS |
| A02 | 8 | The compared pictures wait for the fonts, the drawings and the ending animations | apps/archipel/browser/table-content.browser.test.ts:222-235 | `await Promise.all([document.fonts.ready, ...drawn, ...ending.map(({ finished }) => finished)]);`, called first in `shootInside`, which takes every compared picture | PASS |
| A03 | 8 | The merchant's may differ by 5 of 255 | table-content.browser.test.ts:38, 373 | `const REDRAWN_DIFFERENCE = 5;` and `toBeLessThanOrEqual(REDRAWN_DIFFERENCE)`. The light test keeps its limit of 1 | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D01 | `fa163bdda` bot-policy.core.test.ts:507-518, `expect(played).toEqual([1, 2, 3].map((seed) => playBotGame({ ...options, seed })))` and `'None of 20 bot games from seed 1 shows the case'`. With `SEEDS_TRIED = 1` both tests fail. With a loop that never advances the seed the first one fails | PASS |
| R02 | D07 | `fa163bdda` mutate-changed.test.ts:100, `it.each(['vitest.config.ts', 'vitest.mutation.config.ts', 'vitest.timeout.config.ts'])`, `expect(calls).toEqual(['--dir apps/web exec stryker run --dryRunOnly'])`. With `\|\.timeout` removed from mutate-changed.sh:91, the timeout case fails | PASS |
| R03 | D10 | `fa163bdda` scripts/browser/cdp-session.test.ts:42, `rejects.toThrow(/^SyntaxError: Failed to execute .* is not a valid selector\.$/u)`. With the throw of cdp-session.ts:47-48 deleted, it fails | PASS |
| R04 | B03 | `fa163bdda` docs/standards/12-linting-and-gates.md:45, `such as Talos's list of further French words`. `.oxlintrc.json:739-744` holds that override | PASS |
| R05 | B04 | `fa163bdda` inventory row 40 now names `cdp-session.test.ts`. Asked here for `querySelectorAll('button[')`, Chromium sent the same type, subtype, class name, multi-line description and exception position as the test's reply. The test leaves out `preview` and `stackTrace`, which the code does not read | PASS |
| R06 | C05 | `fa163bdda` table-content.browser.test.ts:222. The whole `test:browser` passes 130 of 130, and the two picture tests passed at all four widths in 14 runs of 14, where round 1 counted failures in 6 of 14 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 8 changed code files>` | exit 0, no output. `typecheck` of archipel and `typecheck:tooling` exit 0 | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any`, `grep -nE '\bas [A-Za-z]'` | Only test titles and `as const` | PASS |

No source file under `apps/` or `infra/` changed since round 1, only tests, so the `reviewer` bullets have nothing to read.

## C. Tests pass

`<reviewed-sha>` is 262ffd9a2d94ea88050169682f88732594823c03.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed <reviewed-sha> --coverage --reporter=verbose` | 0, 85 tests in `bot-policy.core.test.ts` and `game-statistics.core.test.ts` | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed <reviewed-sha> --reporter=verbose` | 0, no test file selected: under `api/` only two core tests changed | not applicable |
| C03 | root | `pnpm exec vitest run --changed <reviewed-sha> --reporter=verbose` | 0, 3 files, 54 tests | PASS |
| C04 | root | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose` | 0, 17 tests | PASS |
| C05 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser` | 0, 130 tests | PASS |
| C06 | @borso-app/archipel, root | every `*.utils.ts` has a sibling test | no file without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: `OscillatorNode` is refused | `'an Edit that builds the oscillator itself'` at no-hand-drawn-art.core.test.ts:80. With `OscillatorNode` removed from the pattern, it fails | PASS |
| D02 | 8: the pictures are taken once the page is still | **structural:** `await waitUntilStill(page);` at table-content.browser.test.ts:235 precedes every compared picture. A test of a race would itself be flaky. The 14 runs of R06 are the measure | PASS |
| D03 | 8: a tolerance of 5, which still sees a covered merchant | `it('keeps the merchant whole with a walled city on any corner and the robber on the token')` at table-content.browser.test.ts:361, `toBeLessThanOrEqual(REDRAWN_DIFFERENCE)`. With the merchant drawn under the figures in `BoardDrawing.tsx`, it fails at all four widths, with differences of 197 to 203 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | Since round 1 it touches no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and adds no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Both questions of round 1's notes are answered in the code: `hasEverHeldAnAward` reads the whole game, and the hook refuses `OscillatorNode`.
- The browser runs used the Chromium of this image, not the one CI installs. CI's `archipel-table` job runs them there.
- The 3 of 255 that inventory row 41 calls measured was not measured again here. The passing runs show only that the difference is at most 5.

## Verdict: PASS
