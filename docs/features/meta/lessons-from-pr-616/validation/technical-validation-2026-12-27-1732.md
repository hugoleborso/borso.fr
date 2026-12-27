# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 32b945009c91e761b5bcbf28c1b35d926cfaed7d
- Run at: 2026-12-27T17:32:16Z
- Round: 1, on the revision made since the review that passed
- Reviewed: 021e20bb51584c49a4ea7f3fedcfce49786d328c
- Touched workspaces: @borso-app/archipel (browser suite only)

This report reads what `021e20bb5` changed under `.github`, `apps` and `inventory.md`, and nothing else. The other rows of the spec stand in the earlier reports. The spec does not name this change, so the claims come from the brief, the commit message and the inventory. No use case is routed to /visual-validation. Every probe and planted defect was removed before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | The ask | The job is faster "without losing the defects it catches" | apps/archipel/browser/browser-table.test-utils.ts:150 | `if (idle === undefined) await page.goto(address);` opens the home page, and the game is reached by a `popstate` inside the running site, for the first table too. No browser test opens a game by its link any more. Failing case: in `site/src/lib/navigation.store.ts`, make the first snapshot of a game address the home screen. A friend who taps an invitation, or reloads during a game, lands on the home page. With the helpers of `32b945009`, 27 of 27 tests of `contacts`, `blocker-move.phone` and `table-content.phone` fail. With this commit, 27 of 27 pass, and so do the 2430 core tests of the site. Nothing in the repository catches it now | FAIL (blocking) |
| A02 | Commit message, and inventory "no longer check" | "only the first table of a file opens from nothing", "Only the first table of a file loads the whole site" | browser-table.test-utils.ts:150-159, inventory.md:58 | The first table does not open from nothing. It opens from a loaded home page, whose pictures and first render are done, since `goto` waits for the `load` event. Second case: a board that never hears its figures are decoded (`announceImages` calls no listener). The old helpers fail 6 of the 27 tests, the new ones none. Core tests catch that one, in 5 tests. The inventory hides the loss of A01 from its reader. True once A01 is fixed as below | FAIL (non-blocking) |
| A03 | The ask | The job is faster | runs 52140898982 and 52142563423 | Here, `board-size.phone short-table table-content.phone` take 36.9 and 34.7 s with the old helpers, 31.8 and 29.6 s with the new. In CI the job took 324 s before and 323 s after, Vitest 273.6 s and 270.0 s, the sum of the tests 759 s and 740 s | PASS here, no gain shown in CI. See Notes |
| A04 | Question: `[data-left]` | The old screen is gone when the wait ends | browser-table.test-utils.ts:154, 160; site/src/components/organisms/AppShell.tsx:21 | `key={composeScreenPath(navigation.screen)}` gives each code its own `main`, so the marked node leaves with all the state, scroll and sheets under it. Were the node reused, React would leave the attribute and the wait would time out, not pass. When the old screen has no `[data-revision]`, it shows no table, so the wait has nothing to prove | PASS |
| A05 | Question: what a test leaves | Nothing of a game reaches the next one | browser-table.test-utils.ts:111-112, 188-190 | Probe after a draft and a scrolled table: scroll 0, focus on `BODY`, one board, no tray, no added style. The window and the motion are set again at each opening. `unrouteAll` removes the route `failToResume` adds. A late request of the old game gets a 404 and never enters `sent`, because the route reads the new code. Cached games, planned builds and the seat token are keyed by code. The one test that leaves a style closes its page (table-content.test-utils.ts:245). What stays is the tokens of old games in `localStorage`, which nothing lists | PASS |
| A06 | Question: a test that fails before `close` | The next table is clean | browser-table.test-utils.ts:108-110 | `idlePages.delete(browser)` runs at the opening, so a page comes back only through a `close` that passed. Probe: a test hides every seat, opens a sheet and throws. The next one gets a new page, sees the seats and no sheet | PASS |
| A07 | Question: one code for two games | Two games of a page never share a code | browser-table.test-utils.ts:107 | `randomUUID().slice(0, JOIN_CODE_LENGTH).replaceAll(/[01]/gu, 'Z')` can repeat. The chance is 1.7 in a million per pair. The files hold fewer than 1,800 pairs of tables, so under 0.3 % of the runs. Failing cases, with the code forced: twice in a row, the opening waits until the test times out. With another game between, the table shows the cached revision 900 where the test asked for 109, and the measures read the wrong game. A counter in place of the draw removes both. Fix size: one line | FAIL (non-blocking) |
| A08 | Commit message | "The job also runs when package.json changes" | .github/workflows/ci.yml:531 | `- 'apps/archipel/package.json'`. It closes B03 of the previous report | PASS |
| A09 | Inventory row 06 | "`test:browser` now sets it in both, and a test holds it in Archipel" | apps/{archipel,pragma}/package.json:21 | True. It closes A08 of the previous report | PASS |
| A10 | Inventory row 06 | "CI still took 324 s on a slower machine (run of `32b945009`)" | the same run | 324 s is right. That the machine was slower is not measured: the log of that run names no processor and times nothing alone. Failing case: a reader takes the gain of the production React as shown in CI, where the same cases took 256 and 282 s before it, and 274 s with it. Say "maybe", or leave the machine out | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file outside the tests' helpers and one workflow. The four helpers were read in full | `TABLE_COLOURS` lost its last outside reader and its `export` together, and no caller passed other colours | PASS |
| B02 | Lint, and no `any` | `pnpm exec oxlint apps/archipel/browser`, `grep -nw any` on the four files | Lint prints nothing. The one `any` is a word of a test name | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 32b945009c91e761b5bcbf28c1b35d926cfaed7d` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser, any order | `run test:browser contacts blocker-move.phone table-content.phone short-table seat-row.smallest board-size.phone scrolled-phone --sequence.shuffle.tests` with seeds 1, 2 and 3: 96 of 96 each time | 0 | PASS |
| C04 | @borso-app/archipel, browser, one test alone | Eight runs with `-t`, on `short-table`, `contacts`, `table-content.phone` and `board-size.phone`: nine tests pass, as in the whole files | 0 | PASS |
| C05 | @borso-app/archipel, whole suite | CI run 52142563423 on `021e20bb5`: 296 tests pass | success | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A game opens by its own link | None since this commit, see A01. Before it, every table of the suite | FAIL (blocking), the same defect as A01 |
| D02 | The check of the parts that touch still finds a defect on a page used before | `it.each(…)('names $defect, and nothing before')` at apps/archipel/browser/contacts.browser.test.ts:61. `expect(await listContacts(table.page)).toEqual([])` at line 63 then `toContainEqual(expect.stringMatching(named))` at line 66, in three random orders | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `idlePages` (browser-table.test-utils.ts:31) | Can two tests hold one page? | No product code and no database. The map is keyed by browser, each `describe` starts its own, and an opening takes the page out before it uses it | PASS |

## Blocking findings

- A01, D01 — no test opens a game by its link any more. A site that sends every game link to the home page passes the browser suite and the core tests.

The smallest fix was tried here: when no page is idle, set the token with `addInitScript`, then `page.goto(new URL(code, address).href)`, and keep the `popstate` for the next tables. The defect of A01 then fails 27 of 27 tests, the one of A02 fails 1, and the clean run passes in the same time (16.8 s against 17.7 s).

## Non-blocking findings

- A02 — the commit message and the inventory say the first table opens from nothing. It opens from a loaded home page.
- A07 — two games of one page can draw the same code, under 0.3 % of the runs. A counter cannot.
- A10 — "on a slower machine" is not measured.

## Notes

- **CI shows no gain yet.** The job took 323 s with this commit and 324 s without it, one run each. It is still 43 s over the budget of 280 s that the previous report names. Should the inventory give this figure before the change is called a gain?
- The first opening sends its `popstate` right after `load`. If React has not yet subscribed to the address, the event is lost and the test times out. In 156 openings, up to a processor slowed 20 times, it never happened, but once the subscription came 514 ms after `load`. The fix of A01 removes the question.
- The branch has since moved to `8aaafd97d`, which this report does not read. That commit adds `apps/archipel/browser/zz-probe.browser.test.ts`, a probe that prints times. Does it leave before the pull request opens?

## Verdict: FAIL
