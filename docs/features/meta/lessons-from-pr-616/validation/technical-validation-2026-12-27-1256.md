# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 89e52ef155beb0168a83e4886ad1b6fc256b0d61
- Run at: 2026-12-27T13:25:13Z
- Round: 2
- Reviewed: 29dee7dc162ecd13b220779cdc2c2c4e989a5c22
- Touched workspaces: @borso-app/archipel

Round 2 of the review of 12:31. It reads `git diff ee55c5b8abe4c025fa88103bc9b208bb9e81d0f2..HEAD` only. The fix commits carry new scope, behaviour 9 and the received offer, whose files `RushOfferBar.tsx` and `LogCards.tsx` round 1 never read. They get their rows in A, B and D. The other rows stand in the earlier reports. 2 use cases routed to /visual-validation; out of scope for this report. Probes and red runs ran in this worktree. The probe files were deleted, the three components were restored, and `git status --short` printed nothing before this report was written.

"Sweep" below means the built site opened by the repository's own `openTable`, in a cities rush of six with names of 24 W, with the own offer of `startCrossedRush` and a received offer replaced 850 times on each of the six sizes. It holds every split of 1 to 7 kinds a side that fits in eight kinds, each side with 1, 2, 3, 4 or 12 cards of each, and 150 offers of mixed counts. `listContacts` reads each one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 9 | A received offer of more than seven pictures draws one picture of each kind with its count | apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx:42, apps/archipel/site/src/components/molecules/LogCards.tsx:19 | `pictures.reduce((total, copies) => total + copies, 0) > MOST_PICTURES` with `MOST_PICTURES = 7`, and `const copies = isCounted ? 1 : countDrawnCopies(count)` | PASS |
| A02 | 9 | Those pictures are smaller | RushOfferBar.tsx:43 | `isCounted ? 'text-base' : 'text-[1.625rem]'` | PASS |
| A03 | 9 | Any such offer, up to seven kinds for one with twelve cards of each, stays clear of its buttons and of the own offer on the six screens | RushOfferBar.tsx:24 | `'flex min-w-min flex-wrap items-center gap-1'`. Sweep: 0 contact in 5,100 states. The same sweep with `min-w-0` put back names 636, among them two wood and two brick for two wheat at 320 x 568 and 1280 x 720, so the sweep sees the defect | PASS |
| A04 | 2, amended | The tray gets tighter when its room is under 324 px high, on a window under 667 px high | apps/archipel/site/src/styles/tokens.css:372 | `@media (height < 41.6875rem)` is 667 px and `@container (height < 20.25rem)` is 324 px. The amended sentence is what the code does | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03: at 320 x 568 a count covers the card of the next line, with six or seven kinds on one side of the own offer | `503162d31` apps/archipel/site/src/components/organisms/TradeTray.tsx:43, `'flex-wrap cramped:gap-x-1 cramped:gap-y-2': !isDraft`. `crowded-table` draws seven kinds for one, each way, with no contact on the six sizes | PASS |
| R02 | D03: no test draws a sent offer whose row of cards wraps | `503162d31` apps/archipel/browser/crowded-table.test-utils.ts:53 and :54, `startOffersOf({ give: SEVEN_KINDS, receive: { coin: 12 } })` and its reverse. Red run with `cramped:gap-1` put back: 2 tests fail at 320 x 568, "data-count-badge touches data-card span" | PASS |
| R03 | A06 (non-blocking): the scroll area cuts the focus ring of an answer. Commit `29dee7dc1` says it was fixed in `503162d31` | `503162d31` apps/archipel/site/src/components/organisms/OwnOfferTray.tsx:63, `-mx-1 -mt-1 … px-1 pt-1`. Each of the five answers focused from the keyboard at the six sizes, pictured as it is and with `overflow: visible`: 0 pixels differ, and 1 for one answer at 412 x 720, where round 1 found 160 and 175 | PASS |

No finding of the 12:31 report was dismissed.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Blueprint `organism-presentational`, which the file claims to follow: it "leaves every derived string […] to the route's covered core instead of computing it inline" | `RushOfferBar.tsx` read in full | `const isCounted = pictures.reduce((total, copies) => total + copies, 0) > MOST_PICTURES;` at apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx:42. The same decision for a log line, `isLineCrowded`, is in `apps/archipel/site/src/lib/log-line.core.ts:54`, with the same sum. Introduced: this branch. Fix size: one file and its core | FAIL (non-blocking) |
| B02 | Standards checklist | `RushOfferBar.tsx`, `LogCards.tsx`, `TradeTray.tsx` and `OwnOfferTray.tsx` read in full | No other finding | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of `as` on the changed code files | Only `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh ee55c5b8abe4c025fa88103bc9b208bb9e81d0f2` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table short-table --reporter=verbose`: 5 files, 42 tests | 0 | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: past seven pictures, one picture of each kind with its count | `'draws one picture of each kind with its count once the pictures take too much room'` at apps/archipel/site/src/components/organisms/rush/RushOfferBar.test.tsx:54; `expect(countPictures()).toBe(1)`. Red run with the limit removed: "expected 2 to be 1". The limit itself is held by D02, whose offers draw eight pictures: with `MOST_PICTURES = 8`, 2 tests fail at 320 x 568 | PASS |
| D02 | 9: the received offer stays clear of its buttons | `'keeps every part apart when each player is called %s'` at apps/archipel/browser/crowded-table.test-utils.ts, on the two offers of :53 and :54. `table.show` checks each state, `expect(await listContacts(page)).toEqual([])` in `waitUntilApart` of apps/archipel/browser/browser-table.test-utils.ts. Red run with `min-w-0`: 10 tests fail, "data-card span «12» touches rush-offer button" | PASS |
| D03 | 9: the received offer stays clear of the own offer | The same test. Red run with the limit removed: 2 tests fail at 320 x 568, "data-card span touches rush-offer" | PASS |
| D04 | 8: the red mark of a refused action stands over the tray | `'shows the piece a refusal is about on a light badge, …'` in apps/archipel/site/src/components/organisms/BoardStage.test.tsx; `expect(badge?.parentElement?.className).toContain('z-20')` at :185. Red run without `z-20`: it fails | PASS |
| D05 | 9: the smaller pictures and their counts are readable | routed to /visual-validation | routed |
| D06 | 2: elsewhere the tray looks as before | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --stat` of this revision holds no service, repository, controller, `api/` or `domain/` file | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01 — the choice between pictures and counts is computed inside the component, where its twin for a log line is in the core file.

## Notes

- With two kinds on each side of the own offer and names of 23 ordinary characters, the list of answers is as high as its content at the six sizes, so the new padding of the list did not bring a scroll.

## Verdict: PASS
