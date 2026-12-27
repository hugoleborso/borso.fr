# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 5d80245ed97ed66c544cf57af1ba0b3d899d3dba
- Run at: 2026-12-27T17:00:08Z
- Round: 1, on the revision made since the review that passed
- Reviewed: 32b945009c91e761b5bcbf28c1b35d926cfaed7d
- Touched workspaces: @borso-app/archipel, @borso-app/pragma (browser suites only)

This report reads `git diff 5d80245ed 32b945009 -- apps docs/features/meta/lessons-from-pr-616/inventory.md` only. The other rows of the spec stand in the earlier reports. The previous report has no finding, so none was dismissed. The spec does not name this change, so the claims come from the brief, the commit message and the inventory. The one commit between, `50b6bc11a`, dropped cases that `32b945009` brings back, so no other test file differs from `5d80245ed`. No use case is routed to /visual-validation.

The probes and the planted defect were removed before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | The change | Archipel's suite opens a site with the React that ships | apps/archipel/package.json:21 | `NODE_ENV=production vitest run --config vitest.browser.config.ts`. The new test passes on the built script | PASS |
| A02 | The change | Pragma's two builds bundle the React that ships | apps/pragma/package.json:21 | Both builds were repeated from a probe test, in the worker where they run. With the script, the site holds `react-dom-client.production.js` and `react-jsx-runtime.production.js`, and the band page holds `react.production.js`. Without the variable, each holds the `.development.js` files | PASS |
| A03 | The change | CI calls the same script | .github/workflows/ci.yml:543, 581, 586 | `pnpm --filter @borso-app/archipel run test:browser`, and `pnpm --filter @borso-app/pragma run test:browser` for each engine | PASS |
| A04 | The ask | No check relied on `NODE_ENV` not being production | apps/archipel/site/src/routes/RootPage.tsx:13, apps/{archipel,pragma}/site/src/sw/service-worker.setup.ts:8 | No code of the two apps reads `NODE_ENV`. `import.meta.env.DEV` guards two things: the `?board` preview, which no browser test opens, and the service worker, which both `newContext` calls of Archipel block with `serviceWorkers: 'block'`. Pragma's band page imports neither. No browser test reads the console or a page error, so no development warning of React was a check | PASS |
| A05 | Inventory row 06 | "324 s then 341 s on the same code" | runs 52130142505 and 52134280599 | 15:27:48 to 15:33:12 is 324 s. 16:01:14 to 16:06:55 is 341 s. Only documents changed between the two | PASS |
| A06 | Inventory row 06 | "Vitest sets `NODE_ENV=test`, so both browser suites built the site with the development React" | probe of A02 | True of both builds of Pragma and of Archipel's | PASS |
| A07 | Inventory row 06 | "an opened table took 815 ms and a drawn state 120 ms, against about 610 and 80" | probe, 12 tables and 60 draws a run, two runs each | An opened table: 358 and 399 ms with production, 496 and 480 ms without, a gain of the same order. A drawn state: 46 and 51 ms against 50 and 51. That probe changed only the revision, so it does not contradict the gain on a state that differs | PASS for the opened table, the drawn state not reproduced |
| A08 | Inventory row 06 | "`test:browser` now sets it, and a test holds it" | apps/archipel/browser/built-site.browser.test.ts:4 | Only Archipel has the test. Failing case: remove `NODE_ENV=production` from `apps/pragma/package.json`, and its six browser tests still pass while they bundle the development React. The sentence speaks of both suites | FAIL (non-blocking) |
| A09 | Inventory, "no longer check" | "An emoji counted too narrow is now caught by the row of seats alone" | report 1600, row D02 | One test fails after, `seat-row.smallest-phone`, and `crowded-table` no longer does. The tests are the same as in that report | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file changed outside the tests, their setup and two `package.json`. The new test and the setup were read in full | The name of the test states the behaviour, and the added sentence of the blueprint is true | PASS |
| B02 | Lint, and no `any` | `pnpm exec oxlint apps/archipel/browser apps/pragma/browser`, `grep -nw any` on the two files | Both print nothing | PASS |
| B03 | The new gate runs on the edit it guards | .github/workflows/ci.yml:527-530, the filter of `archipel-table` | It lists `site`, `domain`, `browser` and `*.config.ts`, not `apps/archipel/package.json`. Failing case: a pull request that only removes `NODE_ENV=production` from that file skips every step, and the job is green. The next pull request that touches the site then fails for it. The filter of `pragma-band` has `package.json` and `pnpm-workspace.yaml`. Introduced: the filter is pre-existing, and this branch puts the variable in the file it leaves out. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | both, core | `scripts/pre-push-passed.sh 5d80245ed97ed66c544cf57af1ba0b3d899d3dba` printed `typecheck-archipel typecheck-pragma knip architecture-externals oxlint tests-archipel tests-pragma commitlint` | 0 | PASS |
| C02 | both, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `run test:browser contacts crowded-table short-table scrolled-phone short-phone.browser seat-row.smallest blocker-move.phone`: 121 tests pass in 10 files. `run test:browser built-site`: 1 passes | 0 | PASS |
| C04 | @borso-app/pragma, browser | `run test:browser restart built-site`, in Chromium: 6 tests pass | 0 | PASS |
| C05 | both, whole suites | CI run 52140898982 on `32b945009`: `archipel-table` passes, 296 tests, and `pragma-band` passes in both engines | success | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Archipel's suite tests the React that ships | `it('tests the React that ships, never the slower one of development')` at apps/archipel/browser/built-site.browser.test.ts:4, `expect(code).not.toContain('jsxDEV')` at line 10. Run without the variable, it fails on that line. Line 9 passes there too, so the script it reads is the one of the site | PASS |
| D02 | The check of the parts that touch still finds a defect | `contacts.browser.test.ts` passes with production. The tray of `7b00ef8f7` put back fails `crowded-table` at 320 x 568, 667 x 375, 375 x 553 and 390 x 650, the same four windows as row D01 of report 1600 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --stat 5d80245ed 32b945009` lists one test, one test setup, two `package.json` and documents | PASS |

## Blocking findings

None.

## Non-blocking findings

- A08 — the inventory says a test holds the variable in both suites. Pragma has none.
- B03 — the filter of `archipel-table` leaves out `apps/archipel/package.json`, so the new test does not run on a pull request that only removes the variable.

## Notes

- **The gain does not show in CI yet.** `archipel-table` took 324 s on `32b945009` (16:54:29 to 16:59:53), exactly what `5d80245ed` took with the same cases and the development React. Vitest itself took 274 s, against 256 s and 282 s for the same cases before, and 298 s for the 270 cases of `50b6bc11a`, whose job took 370 s. The runners differ by more than the gain, so one run proves neither a gain nor its absence. The job is 12 s under its limit of 336 s and 44 s over its budget of 280 s. Should the inventory give this figure beside the ones of this machine, and can the job be called faster because of this change before more runs are read?
- The commit message says the number of cases "was not the main cost". The run with 25 fewer cases was the slowest of the four, which agrees, on one run.
- The filter of `archipel-table` also leaves out `pnpm-workspace.yaml`, so a new version of React alone does not run the suite. That is from before this branch.

## Verdict: PASS
