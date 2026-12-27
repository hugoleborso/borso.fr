# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 29dee7dc162ecd13b220779cdc2c2c4e989a5c22
- Run at: 2026-12-27T14:00:32Z
- Round: 1
- Reviewed: 43b750080992f804f7484d0d486ef26e67e5f117
- Touched workspaces: @borso-app/archipel, and `scripts/` at the root

Round 1 on the revision made since the round 2 of 12:56, which passed. It reads `git diff 29dee7dc162ecd13b220779cdc2c2c4e989a5c22...HEAD` only, one commit: the new limit of a received offer (behaviour 9) and a shorter `scripts/pre-push-passed.sh` (behaviour 5). The other rows stand in the earlier reports. The commit dismisses no finding of the previous report. It says it fixed B01, which gets row B01. 2 use cases routed to /visual-validation; out of scope for this report.

"Sweep" below means the built site opened by the repository's own `openTable`, in a cities rush of six, on the six sizes. It draws 197 received offers: every pair of sides of six marks or fewer made of kinds of 1, 2 or 12 cards, and every split into up to eight kinds with 1, 2, 3 or 12 cards of each past six marks. Each is drawn over four own offers (2 kinds for 2, 5 for 3, 7 for 1, 1 for 7) and three sets of answers (all accepted, all countered with 2 kinds against 3, all countered with 5 kinds against 3). That is 2,364 states a size with names of 24 W. At 320 x 568 the first two sets of answers were also drawn with every player called "Camille", then "Maximilienne Wilhelmine", 1,576 states each. `listContacts` reads each state, and an answer is whole when its box is inside the list. The probe files were deleted, the source was restored, and `git status --short` printed nothing before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 9 | A received offer of more than six pictures and numbers draws one picture of each kind with its count, smaller | apps/archipel/site/src/lib/log-line.core.ts:63, apps/archipel/site/src/components/organisms/rush/RushOfferBar.tsx:40 | `sum(kinds.map(({ count }) => Math.min(count, MOST_DRAWN_COPIES))) > MOST_MARKS_IN_AN_OFFER` with `MOST_MARKS_IN_AN_OFFER = 6`. One card is one mark, two cards are two pictures, three or more are a picture and its number. `isCounted ? 'text-base' : 'text-[1.625rem]'` | PASS |
| A02 | 9 | Any offer the game accepts stays clear of its buttons and of the own offer on the six screens | RushOfferBar.tsx:24 and :40 | Sweep: 0 contact in 14,184 states with names of 24 W, and in 3,152 with ordinary names | PASS |
| A03 | 9 | At least one answer to the own offer shows whole, for any received offer the game accepts, on the six screens | log-line.core.ts:40, `const MOST_MARKS_IN_AN_OFFER = 6;` | At 320 x 568, in a cities rush of six with the default names of the browser tests, the own offer gives wood, brick, wheat, wool and ore for paper, cloth and coin, one of each, and all five players accept. A received offer of wood, brick, wheat and wool for 2 ore is six marks, so it keeps the large pictures, one kind per line, 128 px high. The list of answers is 42 px high and its answers are 46 and 54 px high. None is whole at any scroll, and the mark under every name is hidden. The same with every player called "Camille", and for 2 of one kind against 1 of four others. With names of 24 W, 12 received offers do it over each of the three larger own offers when all accept, the smallest being 1 card for 1, 2 and 2 | FAIL (blocking) |
| A04 | 5 | `scripts/pre-push-passed.sh` still prints nothing and fails when no push was recorded | scripts/pre-push-passed.sh:40 | `done < <(tac "$record" 2>/dev/null)` then `exit 1`. Run in a new repository without a record: no output, exit 1. On this branch it prints the gates of the last push | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | B01 of the 12:56 report: the choice between pictures and counts is computed inside the component | `RushOfferBar.tsx` and `log-line.core.ts` read in full | Fixed. `const isCounted = isOfferCrowded([...given, ...asked]);` at RushOfferBar.tsx:40, and the rule is in `log-line.core.ts:63` | PASS |
| B02 | Standards checklist | `RushOfferBar.tsx`, `log-line.core.ts` and `pre-push-passed.sh` read in full against every `reviewer` bullet, and the blueprint `core-decision` | No finding | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of `as` on the changed code files | Only `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 29dee7dc162ecd13b220779cdc2c2c4e989a5c22` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint tooling`. The two changed test files, run again: 12 tests pass | 0 | PASS |
| C02 | root tooling, which holds `scripts/pre-push-passed.test.ts` | The same line prints `tooling` | 0 | PASS |
| C03 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C04 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table short-table --reporter=verbose`: 5 files, 42 tests | 0 | PASS |
| C05 | @borso-app/archipel | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 9: the limit is more than six pictures and numbers | `'is crowded from a seventh mark, a card or the count beside it'` at apps/archipel/site/src/lib/log-line.core.test.ts:32; `expect(isOfferCrowded(offer([12, 3, 2]))).toBe(false)` and `expect(isOfferCrowded(offer([2, 2, 2, 1]))).toBe(true)`. Red run with a limit of 7: "expected false to be true" | PASS |
| D02 | 9: the number beside a picture counts too | The same test, `expect(isOfferCrowded(offer([3, 3, 3, 3]))).toBe(true)`, and `expect(…className).toContain('text-base')` at apps/archipel/site/src/components/organisms/rush/RushOfferBar.test.tsx:64. Red run with `countDrawnCopies(count)` put back: both files fail | PASS |
| D03 | 9: past the limit, one picture of each kind with its count | `'draws one picture of each kind with its count once the pictures take too much room'` at RushOfferBar.test.tsx:54; `expect(countPictures()).toBe(1)` | PASS |
| D04 | 9: the received offer stays clear of its buttons and of the own offer | `'keeps every part apart when each player is called %s'` in apps/archipel/browser/crowded-table.test-utils.ts, on the offers of seven kinds for one and one for seven; `expect(await listContacts(page)).toEqual([])` in `waitUntilApart` of apps/archipel/browser/browser-table.test-utils.ts | PASS |
| D05 | 9: at least one answer to the own offer shows whole | routed to /visual-validation | routed |
| D06 | 9: the smaller pictures and their counts are readable | routed to /visual-validation | routed |
| D07 | 5: nothing is printed when a push is missing | `'follows several pushes back to the base, and stops where one is missing'` at scripts/pre-push-passed.test.ts:86, green in the `tooling` gate | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | The name list of the diff holds no service, repository, controller, `api/` or `domain/` file, and the changed code adds no module-level variable that changes | PASS |

## Blocking findings

- A03 — at 320 x 568, a received offer of four kinds for two cards of a fifth leaves no whole answer to an own offer of eight kinds, with ordinary names, and hides every mark of acceptance.

## Non-blocking findings

None.

## Notes

- The message of `43b750080` says "one whole answer always in sight" over 48 received offers. The offers that fail A03 have five or six marks, just under the new limit, so they keep the large pictures. No six-mark offer is in the browser tests either.
- With names of 24 W, answers that are counters hide sooner. At 320 x 568, 53 states with counters of 2 kinds against 3 leave no whole answer, 2 of them over an own offer of 2 kinds for 2. With counters of 5 kinds against 3, it is 371 states at 320 x 568 and 52 at 375 x 553. There the list is at times as high as the answer but its padding cuts it by about 2 px. Does "at least one answer shows whole" include counters that long? The spec does not say.
- The four other sizes, 390 x 650, 412 x 720, 667 x 375 and 1280 x 720, always show a whole answer in the sweep.

## Verdict: FAIL
