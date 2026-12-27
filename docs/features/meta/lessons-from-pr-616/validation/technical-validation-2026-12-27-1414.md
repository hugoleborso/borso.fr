# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 29dee7dc162ecd13b220779cdc2c2c4e989a5c22
- Run at: 2026-12-27T15:02:19Z
- Round: 2
- Reviewed: 5b7b4112ab8b87357beec6ff3a4d07abb82fd3c7
- Touched workspaces: @borso-app/archipel

Round 2 on the report of 13:28, which failed on A03. It reads `git diff 43b750080992f804f7484d0d486ef26e67e5f117..HEAD` only, two commits: the smaller pictures under 360 px, and the sentence of behaviour 9 that says when one answer shows whole. The other rows stand in the earlier reports. 2 use cases routed to /visual-validation; out of scope for this report.

"Sweep" below means the built site, opened by the repository's own `openTable` in a cities rush of six. It draws 197 received offers: every pair of sides of six marks or fewer made of kinds of 1, 2 or 12 cards, and every split into up to eight kinds with 1, 2, 3 or 12 cards of each past six marks. Each is drawn over five own offers (2 kinds for 2, 4 for 4, 5 for 3, 7 for 1, 1 for 7), with all five players having accepted, then none. That is 1,970 states for one size and one set of names. The names are the default ones of the browser tests, then "Maximilienne Wilhelmine" for everyone, then "Jean-Christophe Beaumont" (24 characters) for everyone. `listContacts` reads each state. An answer is whole when its box is inside the list, within half a pixel. No inset was set. The probe file was deleted and the component restored before this report was written.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, four kinds for two cards of a fifth leave no whole answer at 320 x 568 | `5b7b4112a` apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx:42, `const hasLongSide = Math.max(given.length, asked.length) > MOST_LARGE_KINDS_A_SIDE;`. The failing case now gives a bar of 56 px, where it gave 128, and a whole answer. With the new class switched off, the same probe finds no whole answer again: list 42 px, answer 54 px. The sweep finds 0 state without a whole answer and 0 contact in 35,460 states, over the six sizes and the three sets of names. The bar is 88 px high at most at 320 px | PASS |
| R02 | A03, its part on names of 24 W, which `24dfbb9f9` takes out of the promise ("an answer shows 72 of its 76.6 px and the list scrolls") | The claim holds on the code it was written for: with the class of `5b7b4112a` switched off, 12 cards for 1, 12 and 1 give a list of 72 px and an answer of 76.56 px, and the list has `overflow-y-auto` (OwnOfferTray.tsx:63). It no longer happens after `5b7b4112a`: 0 state without a whole answer in 3,940 with 24 W, at 320 x 568 and 375 x 553 | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 9 | Under 360 px wide, three kinds on one side are enough to draw them smaller | RushOfferBar.tsx:24, :42 and :44; apps/archipel/site/src/styles/tokens.css:371 | `const MOST_LARGE_KINDS_A_SIDE = 2;`, `'narrow:text-base': hasLongSide`, `@custom-variant narrow (@media (width < 22.5rem));`, which is 360 px | PASS |
| A02 | 9 | Any offer the game accepts stays clear of its buttons and of the own offer on the six screens | RushOfferBar.tsx:44 | Sweep: 0 contact in 35,460 states with ordinary names and in 3,940 with 24 W | PASS |
| A03 | 9 | With no inset, at least one answer shows whole when the names are ordinary words of up to 24 characters | RushOfferBar.tsx:42 | Sweep: 0 state without a whole answer in 35,460. The same 197 offers with all five players countering 2 kinds against 3, named "Jean-Christophe Beaumont", give 0 in 1,970 at 320 x 568 and 375 x 553 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Blueprint `organism-presentational`, which the file claims to follow: it "leaves every derived string […] to the route's covered core instead of computing it inline" | `RushOfferBar.tsx` read in full | `const hasLongSide = Math.max(given.length, asked.length) > MOST_LARGE_KINDS_A_SIDE;` at RushOfferBar.tsx:42, one line under `isOfferCrowded`, which was moved to `log-line.core.ts` for this reason after the report of 12:56. The new limit is outside the coverage and mutation gates of the core. Introduced: this branch. Fix size: one file and its core | FAIL (non-blocking) |
| B02 | The other `reviewer` bullets of the standards checklist | `RushOfferBar.tsx` read in full. oxlint on the four changed code files prints nothing | No finding | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the four changed code files | Only `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 43b750080992f804f7484d0d486ef26e67e5f117` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint`. `RushOfferBar.test.tsx` and `log-line.core.test.ts`, run again: 12 tests pass | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table short-table board-size.phone board-size.smallest table-content.phone --reporter=verbose`: 8 files, 95 tests, the three `crowded-table` files among them | 0 | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: under 360 px, three kinds on one side are drawn smaller | `'draws one picture of each kind with its count once the pictures take too much room'` at apps/archipel/site/src/components/organisms/rush/RushOfferBar.test.tsx:54; `expect(readSize()).toContain('narrow:text-base')` at :66, on one wood, one brick and one wheat. Red run with a limit of 3: "expected 'flex min-w-min flex-wrap items-center…' to contain 'narrow:text-base'" | PASS |
| D02 | 9: such an offer stays clear of its buttons and of the own offer | `'keeps every part apart when each player is called %s'` in apps/archipel/browser/crowded-table.test-utils.ts, whose moments now hold `startOffersOf({ give: FOUR_KINDS, receive: { ore: 2 } })` at :54; `expect(await listContacts(page)).toEqual([])` in `waitUntilApart` of apps/archipel/browser/browser-table.test-utils.ts | PASS |
| D03 | 9: at least one answer to the own offer shows whole | routed to /visual-validation | routed |
| D04 | 9: the smaller pictures are readable | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | The diff holds no service, repository, controller, `api/` or `domain/` file, and the changed code adds no module-level variable that changes | PASS |

## Blocking findings

None.

## Non-blocking findings

- B01 — the limit of two large kinds a side is decided inside the component, where its twin `isOfferCrowded` is in the core file.

## Notes

- No committed test fails if a whole answer is lost again. The old code gave 0 contact on four kinds for two, so the moment added to `crowded-table` passes without the fix. What holds it is the class in D01, and the visual check. Should the crowded table also count the whole answers?
- `board-parts.test-utils.ts` loses the test of the widest discard, which held each card at 10 px or more. `inventory.md` says so. The crowded table still draws that discard and checks its contacts, not the size of its cards.
- Not measured here: insets, and longer counters than 2 kinds against 3. The spec promises neither.

## Verdict: PASS
