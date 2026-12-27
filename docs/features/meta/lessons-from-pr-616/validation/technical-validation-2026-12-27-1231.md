# Technical validation — A crowded Archipel table never draws two parts over each other

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/lessons-from-pr-616
- Base: 89e52ef155beb0168a83e4886ad1b6fc256b0d61
- Run at: 2026-12-27T12:43:24Z
- Round: 1
- Reviewed: ee55c5b8abe4c025fa88103bc9b208bb9e81d0f2
- Touched workspaces: @borso-app/archipel

This is a round 1 on the revision made since the round 2 of 12:08. It reads `git diff 89e52ef155beb0168a83e4886ad1b6fc256b0d61..HEAD` only, which touches behaviours 1, 2, 4 and 8. The rows of behaviours 3, 5, 6 and 7 stand in the earlier reports. 3 use cases routed to /visual-validation; out of scope for this report. Probes and red runs ran in this worktree. The probe files were deleted, `TradeTray.tsx` and `tokens.css` were restored, and `git status --short` printed nothing after them.

"Probe" below means the built site opened by the repository's own `openTable`, in a cities rush of six with an own offer and a received one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The tray of the own offer never passes the room above the received one, whatever the cards of both and the names | apps/archipel/site/src/components/organisms/TradeTray.tsx:110 | `: 'max-h-full min-h-0',`. Probe of 138 states: the six sizes, one to seven kinds on a side, short names, 24 ordinary characters and 24 W, and insets of 50 and 34 px. Up to four kinds on a side were crossed with every name set and most insets, seven kinds only with ordinary names and no inset. The bottom of the tray never passes the bottom of its room, and the received offer starts 2 px or more under it | PASS |
| A02 | 1 | When the content does not fit, the answers scroll inside the tray | apps/archipel/site/src/components/organisms/OwnOfferTray.tsx:63 | `grid min-h-0 auto-rows-max gap-x-1 overflow-y-auto`. Probe with 24 W: a finger dragged up scrolls the answers to their end, 33 of 33 px at 375 x 553 and 11 of 11 px at 320 x 568, and sends no action | PASS |
| A03 | 2 | No count of cards covers another card | apps/archipel/site/src/components/organisms/TradeTray.tsx:43 | `'flex-wrap cramped:gap-1': !isDraft`. The revision parts the two rows of the tray by 8 px, but a row that wraps still has 4 px between its own lines, and a count hangs 5 px under its card. Failing case: 320 x 568, own offer of one wood, brick, wheat, wool, ore, paper and cloth for one coin → the count of the wood is drawn over the card of the cloth, 20 px wide and 1 px high. `listContacts` returns "data-count-badge touches data-card span", expected `[]`. Giving one coin for the seven others returns three such lines, and one coin for six kinds returns one. Five kinds or fewer are clean, and so are the five other sizes. Introduced: this branch (`main` has `gap-1.75`, 7 px). Fix size: one line | FAIL (blocking) |
| A04 | 2 | No count of cards covers an answer | TradeTray.tsx:107 | `cramped:gap-2`. Same probe: no line names a count and an answer in any state | PASS |
| A05 | 2 | With two kinds on each side and names of 24 ordinary characters, the answers show whole on the six screens with no scroll | OwnOfferTray.tsx:63 | Probe: the height of the list equals its content at the six sizes, 123 px at 320 x 568, 151 at 375 x 553, 152 at 390 x 650, 136 at 412 x 720, 78 at 667 x 375 and 136 at 1280 x 720 | PASS |
| A06 | 2 | Elsewhere the tray looks as before | OwnOfferTray.tsx:63 | `overflow-y-auto` also cuts what the answers draw outside themselves. Failing case: 412 x 720 or 1280 x 720, reach the first answer with the Tab key → the focus ring loses its outer edge on the left and at the top. With `overflow: visible` on the same page the ring is whole (160 and 175 pixels differ). The ring still shows, thinner. At rest the picture is the same to the eye. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| A07 | 4 | A table that is itself outside the window is named | apps/archipel/browser/contacts.test-utils.ts:188 | `isOut(page.getBoundingClientRect(), sight)` gives `['the table leaves the window']` | PASS |
| A08 | 4 | A badge may only cover the part it belongs to | contacts.test-utils.ts:7 | `` `:has(> span > ${BADGE})` `` replaces the list of whole panels. On the crossed rush it matches only the card buttons and the button of the progress stack, no container of several cards | PASS |
| A09 | 8 | The red mark of a refused action stands over the tray | apps/archipel/site/src/components/organisms/BoardStage.tsx:137 | `absolute inset-0 z-20`, over the `z-10` of `GameFloats.tsx:19`. Probe: concluding with a player who no longer has the cards. At the six sizes the centre of the mark and four points near its edge are the topmost element | PASS |

## Dismissed findings

| # | Finding | Reason given in `ee55c5b8a` | Check | Verdict |
|---|---|---|---|---|
| R01 | 12:08, Notes: `board-size` no longer refuses a sheet of pieces that scrolls | "refused by short-table at 375 x 540, the tightest phone that fits" | Red run with 600 px added under every sheet: 8 tests of `short-table` fail, "holds 'the pieces and improvements to build' in a sheet without scrolling" among them | PASS |
| R02 | Visual D3: the table scrolls 37 px at 375 x 553 with insets | "the report knows no phone of that size with a notch" | The visual report of 11:50 says so in its note on D3. The probe finds the same 37 px, and no part of the own offer covered with these insets | PASS |

A01, D03 and R03 of the 12:08 report were fixed and not dismissed. A07, D04 and D05 hold them.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `BoardStage.tsx`, `OwnOfferTray.tsx` and `TradeTray.tsx` read in full | No finding. The three files keep the shape of `organism-presentational` | PASS |
| B02 | "the reason on a disable comment is a claim about that line which a reader can check" | OwnOfferTray.tsx:62 | `-- the one list of the tray, the answers of the other players`. The element is a `<ul>` whose items are all answers | PASS |
| B03 | No scroll except one list of the same elements | OwnOfferTray.tsx:60 | Only the `<ul>` of the answers scrolls. The cards and the withdraw button stay in place | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw "any\|as"` on the six changed code files | Only `as const` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel, core | `scripts/pre-push-passed.sh 89e52ef155beb0168a83e4886ad1b6fc256b0d61` printed `typecheck-archipel knip architecture-externals oxlint tests-archipel commitlint` | 0 | PASS |
| C02 | @borso-app/archipel, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | @borso-app/archipel, browser | `pnpm run test:browser contacts crowded-table short-table seat-row table-content board-size scrolled-phone --reporter=verbose`: 21 files, 265 tests | 0 | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the own offer is never under the received one | `'keeps every part apart when each player is called %s'` at apps/archipel/browser/crowded-table.test-utils.ts:72, on `startCrossedRush('cities')` with three kinds given; `expect(await listContacts(table.page)).toEqual([])` at :79. Red run with `shrink-0` in place of `max-h-full min-h-0`: 4 tests fail, "data-answer touches rush-offer" | PASS |
| D02 | 2: no count covers a card or an answer, between the two rows and over the answers | The same test. Red run with the rows 2 px apart again: 8 tests fail, "data-count-badge touches data-card span" and "touches data-answer" | PASS |
| D03 | 2: no count covers a card inside a row that wraps | None. No state of the browser tests gives or asks for more than three kinds in a sent offer, so the case of A03 passes the whole suite | FAIL (blocking) |
| D04 | 4: a table that leaves the window is named | `'names $defect, and nothing before'` with `'a table that ends under the window'` at apps/archipel/browser/contacts.browser.test.ts:38; `toContainEqual(expect.stringMatching(named))` | PASS |
| D05 | 4: a name one pixel wide is named | The same test with `'a name squeezed to one pixel'` at contacts.browser.test.ts:44; same assertion | PASS |
| D06 | 2: the answers show whole with two kinds on each side | routed to /visual-validation | routed |
| D07 | 2: elsewhere the tray looks as before | routed to /visual-validation | routed |
| D08 | 8: the red mark stands over the tray | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff --stat` of this revision holds no service, repository, controller, `api/` or `domain/` file | PASS |

## Blocking findings

- A03 — at 320 x 568, a count covers the card of the next line when six or seven kinds stand on one side of the own offer.
- D03 — no test draws a sent offer whose row of cards wraps.

## Non-blocking findings

- A06 — the new scroll area cuts the outer edge of the keyboard focus ring of an answer.

## Notes

- The received offer draws two of its own parts over each other, and no behaviour of the spec names it, though its title does. Failing case: 320 x 568, a received offer of five kinds for one → its last card passes 3.1 px under the refuse button, 5.6 px with six kinds and 7.5 px with seven. It is 1.3 px at 375 x 553 with seven, and 1.2 and 3.6 px at 1280 x 720 with six and seven. `RushOfferBar.tsx` is not changed by this branch, so it is on `main` too. Should the spec name it, and `crowded-table` draw it?
- `startCrossedRush` went from two kinds given to three. No repository test now holds the promise that two kinds and ordinary names need no scroll (A05). The probe measured it, and the visual check is its only guard.
- No repository test fails if `z-20` leaves `BoardStage.tsx`, because no browser test shows a refusal. A09 is a measure of today.

## Verdict: FAIL
