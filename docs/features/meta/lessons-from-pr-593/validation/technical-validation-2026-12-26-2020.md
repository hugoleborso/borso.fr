# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: d6f0ba90b45e89052974ec194c601931ee9832be
- Run at: 2026-12-26T20:17:05Z
- Round: 1, on the revision made since [the 20:05 report](./technical-validation-2026-12-26-2005.md)
- Reviewed: e3965e00bd693f532426676c1e98e55b07d55bd7
- Touched workspaces: @borso-app/pragma, documents

This report reads one commit, `e3965e00b`, the diff since `d6f0ba90b`. The 20:05 report passed, so this revision starts a first round. It covers row 51, the edit of row 49, and the new text of behaviour 5 in the poster spec, [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md). The other rows stand in the earlier reports and are left out. 3 use cases routed to /visual-validation; out of scope for this report. Nothing was measured in a browser here. The commit message dismisses no finding.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 51, and poster spec, behaviour 5 | "From 768 px the action bar of a stacked ticket spans the screen" | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:52 and 53 | `'fixed inset-x-0 bottom-0 z-10 flex …'`, and `md:ticket-stacked:mx-auto md:ticket-stacked:max-w-120` is gone, so nothing narrows the box. The built stylesheet no longer holds `max-w-120` | PASS |
| A02 | 51, and poster spec, behaviour 5 | "the buttons stay where they were", in "a 440 px column" | ConcertTicket.tsx:53 | `md:ticket-stacked:px-[calc(50%-13.75rem)]`. The bar is fixed, so 50 % is half the screen, and the column is 2 x 13.75rem = 440 px, centred. The old box was 480 px less two paddings of 20 px (`px-5`), the same 440 px, centred too. The built stylesheet emits `padding-inline-start:calc(50% - 13.75rem)` after `.px-5` | PASS |
| A03 | 51 | Only the stacked ticket from 768 px changes | apps/pragma/site/src/styles/tokens.css:556 | `ticket-stacked` ends at 64rem for a ticket with a poster and at 48rem for one without, so with `md:` the class applies to a ticket with a poster from 768 to 1023 px, and to nothing else. Side by side keeps `ticket-split:px-12` | PASS |
| A04 | 51 | "PR #475 wrote it, and its review asked about it as a question" | `git log -S"max-w-120"`; `technical-validation-2026-12-09-1201.md`, line 103 | The search names `4269f4d7f`, "(#475)". The report asks "Is it meant to be part of 'stacks like on a phone'?" | PASS |
| A05 | Poster spec, behaviour 5, and row 51: "the sentence now says when black shows" | "Where its proportions are not the frame's, black shows beside it or above and below it until it has loaded" | ConcertTicket.tsx:65 and 73 | The sentence is too wide. A 1920 x 1080 poster half received at 390 x 650 has proportions that are not the A4 frame's, and the spec now promises black above and below it. The code shows none: `ticket-stacked:w-full` with `aspect-[auto_210/297]` and `ticket-stacked:h-auto` gives it its own height. The 20:05 browser report measured the same ("Upright [...] the wide one takes its own height"), and noted that a tall one on a sideways phone has no band either. The removed sentence "A wide one takes its own height" was true upright. Introduced: this branch; Fix size: one sentence. The screen is right, only the document is not | FAIL (non-blocking) |
| A06 | 49 | "a poster still downloading has none", meaning no margin | ConcertTicket.tsx:68 and 69 | `loading: POSTER_FRAME`, and only `failed` adds `p-4` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/site/src/components/organisms/ConcertTicket.tsx` | exit 0. `oxfmt --check` exits 0 too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same file | Only `as const` | PASS |
| B03 | Types and build | `pnpm --filter @borso-app/pragma run typecheck`, then `run build` | exit 0 for both | PASS |
| B04 | Document gates | moments, English, dated records, negative claims, media, spec records, named paths, coupled lists, knowledge triggers, stylesheet contents, Tailwind classes, document links, `scripts/kaizen.sh balance` | all exit 0. Balance: added 264, removed 264 | PASS |
| B05 | Standards checklist | `ConcertTicket.tsx` read in full, against blueprint `organism-presentational` | No finding. The new class adds no height unit, no variant and no text | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed d6f0ba90b45e89052974ec194c601931ee9832be --coverage --reporter=verbose` | 0 (10 files, 392 tests, among them `ConcertTicket.test.tsx`, `ConcertsLandingPage.test.tsx` and `screens-fit-safari.test.tsx`) | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |

The commit adds or changes no `*.utils.ts`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The bar spans the screen from 768 to 1023 px, with no hard edge on a wider ticket | Layout in a browser | routed to /visual-validation |
| D02 | The buttons keep their 440 px column | Layout in a browser | routed to /visual-validation |
| D03 | Where black shows around a poster partly received | Layout in a browser. See A05 for the sentence | routed to /visual-validation |

The commit changes no behaviour outside layout, so it needs no new unit test.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git log --stat` of the commit lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one source change is a class string, `md:ticket-stacked:px-[calc(50%-13.75rem)]` (ConcertTicket.tsx:53) | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — behaviour 5 promises black around every poster partly received that is not A4, while an upright wide one and a sideways tall one show none.

## Notes

- The sizes row 51 calls measured were not measured here. They stand if the browser report of this round agrees.

## Verdict: PASS
