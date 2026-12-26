# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 155d56bd353037d7353a1179cb8675b028fbf35d
- Run at: 2026-12-26T19:00:54Z
- Round: 1
- Reviewed: 275be825a9dd4982802dda6aadaaab4ea77e612c
- Touched workspaces: @borso-app/pragma, documents

This report reads only `155d56bd353037d7353a1179cb8675b028fbf35d..HEAD`, the commits `ba8daa877` and `275be825a`. No merge is among them. The other rows stand in [the 18:35 report](./technical-validation-2026-12-26-1835.md) and the three before it. 2 use cases routed to /visual-validation; out of scope for this report. The measures in category A come from the local server in headless Chromium, with a plain coloured picture in place of the poster.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 45 | "the ticket's poster keeps 300 px of height" | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:70 | `max-h-[max(300px,calc(var(--screen-height)-200px-max(28px,env(safe-area-inset-bottom))))]`. An A4 poster is 212 x 300 at 667 x 375, 844 x 390 and 568 x 320, and 230 x 325 at 375 x 553. A poster too wide for the page is lower, 160 px for a 16:9 one at 320 px, because the page's width limits it | PASS |
| A02 | 45 | The fault "a sideways phone drew the ticket 107 px wide with the hour outside it" is fixed | ConcertTicket.tsx:66 and 70 | It is for an A4 poster: the ticket spans 225 to 442 and "7:53 PM" ends at 422. It is not for a narrower one. Failing case: a 1080 x 1920 poster, 667 x 375, English. The poster is 169 px wide, the ticket ends at 420 and "7:53 PM" at 433, so its last letter is cream on the cream page. In French on 22 September, the month and weekday end at 440 past the same edge. The same case fails at 844 x 390 (508 against 522) and 568 x 320 (370 against 384). The upload accepts any proportion. The floor is on the height, and the date needs a width. `STACKED_WIDTH_CLASS.loaded` is `w-fit`, so the poster's width decides | FAIL (blocking) |
| A03 | 45 | The new lowest height keeps what the operator set as the check of a stacked ticket: "the poster's height is capped so the day of the date band shows whole above the action bar's button on the first screen" (`docs/features/pragma/concert-ticket-poster-fills/spec/spec.md`, behaviour 3) | ConcertTicket.tsx:70 and 71 | Failing case: an A4 poster at 667 x 375. The day now spans 390 to 447, below the window, and the button starts at 291. With the former cap put back on the same page, the day spans 237 to 294, and its line box meets the button by 3 px. Same at 844 x 390 (412 now, 242 to 299 before, button at 306) and 915 x 412 (412 now, 264 to 321 before, button at 328). Portrait phones are unchanged at 375 x 553. Neither the row nor the commit message says that this check is dropped on a sideways phone, and behaviour 3 is now untrue there. Introduced: this branch | FAIL (blocking) |
| A04 | 45 | "the panel's is 96 px wide on a small phone", clear of the tab bar | apps/pragma/site/src/components/organisms/ConcertPublicPagePanel.tsx:212 | `w-30 shrink-0 rounded-md max-[22.5rem]:w-24 [@media(height<45rem)]:w-24`. With an A4 poster at 375 x 553, the poster ends at 466 and its card at 483, and the bar starts at 496. At 320 x 568, 466 and 483 against 511. It stays 120 px at 412 x 720 and 375 x 812, where it clears the bar | PASS |
| A05 | 45 | At 320 px the buttons stay in the card | ConcertPublicPagePanel.tsx:212 | Measured at 320 x 568: the buttons end at 287, the card at 304 | PASS |
| A06 | 45 | The panel's poster clears the tab bar, for a poster narrower than A4 | ConcertPublicPagePanel.tsx:212 | Failing case: a 1080 x 1920 poster at 375 x 553, every scroller at its end. The poster ends at 501 and the card at 518, and the bar starts at 496. 5 px of the poster are hidden. Non-blocking, because nothing readable is lost, and with PR #595 merged on top the poster ends at 469. Fix size: one line | FAIL (non-blocking) |
| A07 | 46 | "With its branch merged on top of this one, the poster ends at 266 px and the bar starts at 318 (measured)" | PR #595 at `45d692e2806b764c0c45ef0ff0ceb8cb30b76103` | Merged here without a commit and without a conflict, then undone. At 667 x 375 the poster ends at 266, the card at 283, and the bar starts at 318. Without it, 358 and 375 against 318 | PASS |
| A08 | 44 | "whose site tests now take the API's shape" | apps/pragma/site/src/lib/queries/change-requests.queries.test.tsx:256 | `posterUrl: '/api/concert-registrations/concerts/gig/poster?file=1.png'`. It closes A02 of the 18:35 report | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the five changed `.tsx` files | exit 0, no output. `oxfmt --check` passes too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const`, an import alias, `expect.any` and test names | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Document gates | negative claims, moments, knowledge triggers, coupled lists, ADR numbers and criteria, English, spec records, media, dated records, doc links, `scripts/kaizen.sh balance` | all exit 0. Balance: added 230, removed 230 | PASS |
| B05 | Standards checklist | `ConcertTicket.tsx` read in full, `ConcertPublicPagePanel.tsx` read around the changed line, against the `reviewer` bullets | No finding. The sizes stay on `--screen-height`, which is `100svh` less the notice (tokens.css:258), as 08-styling asks | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 155d56bd353037d7353a1179cb8675b028fbf35d --coverage --reporter=verbose` | 0 (14 files, 641 tests, among them `ConcertTicket.test.tsx`, `ConcertPublicPagePanel.test.tsx`, `ConcertsLandingPage.test.tsx` and `change-requests.queries.test.tsx`). The coverage summary reads 0/0, so it measured no file | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |

Every `*.utils.ts` of pragma has a sibling test.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The members' panel loads the poster from the API's host (D02 of the 18:35 report) | `it('draws a PDF poster to a PNG, then uploads that PNG and saves its key')` in ConcertPublicPagePanel.test.tsx, line 185: ``toBe(`${API_ON_ANOTHER_HOST}${NEW_POSTER_URL}`)``. Probed: with `source={posterUrl}` back, it goes red, expected `https://api.example.test/api/…`, received `/api/…` | PASS |
| D02 | The ticket's poster keeps 300 px of height, loading and loaded | `it('keeps an A4 frame while the poster loads, then sizes the poster part to the poster')` in ConcertsLandingPage.test.tsx, lines 170, 173, 182 and 185, each `toContain('…max(300px,…')`. Probed: with 200 px in the component, it goes red | PASS |
| D03 | The date and the hour stay on the ticket on a sideways phone | Layout at a width | routed to /visual-validation |
| D04 | The panel's poster clears the tab bar, and its buttons stay in the card | Layout at a width | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff --stat` for the round lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and the two source files change class names only | PASS |

## Blocking findings

- A02 — With a poster narrower than A4, such as 1080 x 1920, the hour still leaves the ticket on a sideways phone.
- A03 — On a sideways phone the day is no longer on the first screen, which the poster's spec holds as the operator's check, and nothing records the change.

## Non-blocking findings

- A06 — In the panel at 375 x 553, a 1080 x 1920 poster still ends 5 px under the tab bar until PR #595 merges.

## Notes

- A02 and A03 pull against each other in a stacked ticket: a higher poster makes room for the hour and pushes the day down. Would a ticket whose width does not depend on the poster's height, or the side-by-side layout on a low window, meet both? If A03 is a trade the operator accepts, behaviour 3 of the poster's spec has to say so.
- A 2:3 poster in English puts "11:58 PM" at 438 against a ticket that ends at 436, at 667 x 375. An evening hour with one digit fits.
- Which proportions the band's real posters have was not read. The only one these reports name is 1414 x 2000, which is A4.

## Verdict: FAIL
