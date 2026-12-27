# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 32b945009c91e761b5bcbf28c1b35d926cfaed7d
- Run at: 2026-12-27T17:46:00Z
- Round: 2
- Reviewed: d53d4836db69eae84256c58a7bfd9cb68c559181
- Touched workspaces: @borso-app/archipel (browser suite only)

This report reads `git diff 32b945009 d53d4836d` under `.github`, `apps` and `inventory.md`, and nothing else. The range starts before `021e20bb5`, so that what is left of the shared page would show. The other rows of the spec stand in the earlier reports. The spec does not name this change, so the claims come from the brief, the commit messages and the inventory. 0 use cases routed to /visual-validation. Every probe and planted defect was removed before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Question: a measure or a screenshot before a picture is drawn | A picture not yet seen is still waited for | apps/archipel/browser/browser-table.test-utils.ts:203-205 | `filter((address) => !decoded.includes(address))` then `await Promise.all([document.fonts.ready, ...drawn])`. Probe: a picture added to an open table and served 1.5 s late held the first wait 1590 ms, and the next one 2 ms. An address is recorded only after its decode succeeded, because a failed one throws before `decodedPictures.set` | PASS |
| A02 | Same question | A known picture on a new element is drawn at once | apps/archipel/site/src/lib/board/figure-images.store.ts:11-12 | The board shows three sheets, and the site itself holds all three (`heldInMemory`, `tilesInMemory`) while the page lives. Probe on a cities table: the board was emptied, shot, garbage collected and put back 12 times. The 12 screenshots after `waitUntilStill` equal the first byte for byte, with no image request. Measured on Chrome 159 here. On the Chrome 161 of CI the evidence is the suite, whose tests that compare screenshots pass | PASS |
| A03 | Same question | The record never outlives its document | browser-table.test-utils.ts:189, 156 | `new WeakMap<Page, readonly string[]>()`, keyed by page. Each page has one `goto`, before its first wait, and no test reloads | PASS |
| A04 | Question: does closing the page close its context | It does | browser-table.test-utils.ts:110, 184 | `browser.newPage` sets `page._ownedContext`, and `page.close` closes it (playwright-core 1.66.1). Probe: `browser.contexts().length` is 1 with a table open and 0 after `table.close()`. The tests that open a screen call `page.context().close()`, which also leaves 0 | PASS |
| A05 | Question: a trace of the shared page or of the probe | None | apps/archipel/browser | `grep` for `idlePages`, `popstate`, `unrouteAll`, `data-left`, `JOIN_CODE_LENGTH` and `zz-probe` prints nothing under `apps/archipel/browser`. Against `32b945009`, only the two helpers of this change differ in `apps` | PASS |
| A06 | The ask | The job is faster | runs 52140898982 and 52146115092 | `archipel-table` took 324 s on `32b945009` and 298 s on `d53d4836d`. Vitest took 273.6 s then 242.9 s, and the sum of the tests 759 s then 671 s, with 296 tests each time. One run each | PASS |
| A07 | Brief | The path filter names `apps/archipel/package.json` | .github/workflows/ci.yml:531 | `- 'apps/archipel/package.json'` | PASS |
| A08 | Inventory row 06 | "CI still took 324 s (run of `32b945009`)" | the same run | 16:54:29 to 16:59:53 | PASS |
| A09 | Inventory row 06 | "each drawn state waited 107 to 177 ms for pictures already decoded, where the older Chrome of this machine takes 1 to 3 ms" | job log of run 52143696142 | `PROBE decode 171 116 107 121 114 118 177 145 144`, on Chrome 161.0.8219.4. Here, on Chrome 159.0.8154.112, the same nine decodes take 2 to 3 ms | PASS |
| A10 | Inventory row 06 | "`test:browser` now sets it in both, and a test holds it in Archipel" | apps/{archipel,pragma}/package.json, apps/archipel/browser/built-site.browser.test.ts:10 | Read in report 1732, row A09, and unchanged since. The Archipel test passes here | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, D01: no test opens a game by its link | `d53d4836d` browser-table.test-utils.ts:156, `await page.goto(new URL(CODE, address).href)`. The defect was planted again, the first snapshot reading `/` for a game link. The site then showed the home page at `/KX7PQ`, and 10 of 10 tests of `contacts.browser.test.ts` failed | PASS |
| R02 | A02: "only the first table of a file opens from nothing" | `d53d4836d` takes the shared page and the inventory line out. Every table opens from nothing again | PASS |
| R03 | A07: two games of one page can draw one code | `d53d4836d` browser-table.test-utils.ts:29, `const CODE = 'KX7PQ'`, one context per table | PASS |
| R04 | A10: "on a slower machine" is not measured | `d53d4836d`, the words left the inventory | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file outside the tests' helpers and one workflow. The two helpers were read in full | No finding | PASS |
| B02 | Lint, types, no `any` | `pnpm exec oxlint apps/archipel/browser`, `pnpm --filter @borso-app/archipel run typecheck`, `grep -nw any` on the two helpers | All three print no error and no match | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 32b945009c91e761b5bcbf28c1b35d926cfaed7d` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `run test:browser contacts short-phone scrolled-phone table-content.phone built-site`: 99 of 99 tests pass in 6 files | 0 | PASS |
| C04 | @borso-app/archipel, whole browser suite | CI run 52146115092 on `d53d4836d`: 296 tests pass in 27 files | success | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A game opens by its own link | Every test that opens a table, through `openTable`. The planted defect of R01 fails 10 of 10 tests of `contacts.browser.test.ts` | PASS |
| D02 | The check of the parts that touch still finds a defect | `it.each(…)('names $defect, and nothing before')` at apps/archipel/browser/contacts.browser.test.ts:61, `toContainEqual(expect.stringMatching(named))` at line 66 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `decodedPictures` (browser-table.test-utils.ts:189) | Can two tests share it? | No product code and no database. It is keyed by page, and each table or screen opens its own | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The inventory stops at "Each picture is now decoded once per page" and gives no result. Should it add the 298 s of run 52146115092? That is under the limit of 336 s and still 18 s over the budget of 280 s that report 1700 names. It is one run, and the same code has varied by 17 s before.
- If a test ever reloads a page or sends it to another address, `decodedPictures` would skip pictures the new document has not decoded. No test does that today.

## Verdict: PASS
