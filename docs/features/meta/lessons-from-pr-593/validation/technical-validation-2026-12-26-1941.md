# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 53bd048f92e8f3fecf52b1134680c4c2769d6468
- Run at: 2026-12-26T19:44:54Z
- Round: 2, on [the 19:28 report](./technical-validation-2026-12-26-1928.md)
- Reviewed: 4c548e48fa7a57a8fee3ede520877071c08336e5
- Touched workspaces: @borso-app/pragma, documents

This round reads one commit, `4c548e48f`, the diff since `d601361b9`. The other rows of the inventory stand in the earlier reports and are left out. The poster spec is [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md). 2 use cases routed to /visual-validation; out of scope for this report. Nothing was measured in a browser here. No commit message dismisses a finding.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 49 | "Loading, loaded and failed are three states, and only the failed one has the frame with a margin" | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:67 | `loading: POSTER_FRAME,` and `` failed: { ...POSTER_FRAME, poster: `aspect-[210/297]! p-4 ${POSTER_FRAME.poster}` }, `` with `onError={() => setPosterState('failed')}` at line 277 | PASS |
| A02 | 49 | "so a poster still downloading keeps touching its edges", for a poster that replaces one that failed | ConcertTicket.tsx:257, 276 and 277 | Failing case: the first poster answers 404, a member replaces it while the page is open, and the new file is downloading. Nothing sets the state back when `posterUrl` changes, so the new picture keeps `aspect-[210/297]! p-4` until `onLoad`. Those are the classes the 19:28 report measured as a 16 px band around a part-painted poster. Probed in jsdom: after `fireEvent.error`, a rerender with a second address leaves `p-4` on the picture. Non-blocking, like A04 of that report: it takes a failure and a replacement in one visit, and ends when the picture loads. Introduced: this branch. Fix size: one file, for example `key={concert.posterUrl}` with the state in a component around the picture, or the address that failed kept in place of the flag. A fix must keep behaviour 5, the width held while one loaded poster replaces another | FAIL (non-blocking) |
| A03 | 49 | "The column's margin is 28 px under 1024 px" | ConcertTicket.tsx:53, 121 and 123 | `ticket-split:px-12 max-lg:ticket-split:px-7` on the buttons, the venue and the message, the three padded parts of the column. In the built stylesheet `.max-lg\:ticket-split\:px-7` has the same specificity as `.ticket-split\:px-12` and comes after it, inside `not all and (min-width:64rem)`, so it wins from 768 to 1023 px and not above | PASS |
| A04 | Poster spec, behaviour 5 | The ticket keeps its width while another poster replaces a loaded one, and is an A4 frame when a poster fails | ConcertTicket.tsx:276 | The state changes only in `onLoad` and `onError`, so a replacement in progress keeps `loaded: { ticket: 'ticket-stacked:w-fit', …}`. A failure moves it to `failed`, which spreads `POSTER_FRAME`, the A4 width | PASS |
| A05 | Commit | The refactors that ride along change nothing | ConcertTicket.tsx:186 and PreviewImage.tsx:15 | `Notch` composes the same `NOTCH_CLASS` with the same four strings. `<img src={source} alt={alternativeText} {...image} />` passes on `className`, `onLoad` and `onError`, the only other props its type accepts | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03, a band around a poster that downloads, and a poster that is not A4 stretched | `4c548e48f` ConcertTicket.tsx:68. The `loading` classes are again, string for string, those before `d601361b9`, the version that report measured as touching the edges. The margin and the forced proportions sit on `failed` alone | PASS |
| R02 | A04, no margin when a poster fails after another one loaded (non-blocking) | `4c548e48f` ConcertTicket.tsx:277, `onError={() => setPosterState('failed')}`. The test loads the picture, then fails it, and expects the margin | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the three changed `.tsx` files | exit 0. `oxfmt --check` exits 0 too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const` | PASS |
| B03 | Types and build | `pnpm --filter @borso-app/pragma run typecheck`, then `run build` | exit 0 for both | PASS |
| B04 | Document gates | moments, negative claims, English, media, dated records, ADR numbers, spec records, named paths, coupled lists, knowledge triggers, Tailwind classes, `scripts/kaizen.sh balance` | all exit 0. Balance: added 259, removed 264 | PASS |
| B05 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read in full | `it('loads the poster from the host of the API, beside the date on a sideways phone'` at apps/pragma/site/src/components/organisms/ConcertTicket.test.tsx:15 now also holds the margin of a failed poster, which its name does not say; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B06 | Standards checklist, the other bullets | `ConcertTicket.tsx` and `PreviewImage.tsx` read in full | No finding. The three looks go through a lookup record, and the state's type is derived from it, `keyof typeof STACKED_WIDTH_CLASS` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed d601361b99df03dcae645166fe5940111188aee9 --coverage --reporter=verbose` | 0 (22 files, among them `ConcertTicket.test.tsx`, `ConcertsLandingPage.test.tsx`, `ConcertPublicPagePanel.test.tsx` and `screens-fit-safari.test.tsx`) | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |

The commit adds or changes no `*.utils.ts`.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 49: a poster that downloads has no margin | `it('loads the poster from the host of the API, beside the date on a sideways phone')` at ConcertTicket.test.tsx:15, line 36: `expect(poster.classList.contains('p-4')).toBe(false)`. Probed: with `p-4` back on `loading`, line 36 fails | PASS |
| D02 | 49: a poster that fails after one loaded has the margin | The same test, lines 39 and 40: `fireEvent.error(poster)`, then `expect(poster.classList.contains('p-4')).toBe(true)`. Probed: without `onError`, line 40 fails | PASS |
| D03 | 49: the icon of a replacement that failed is whole, in the A4 frame | Layout in a browser | routed to /visual-validation |
| D04 | 49: without a poster, the main button stays inside its margin from 768 px | Layout at a width | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state on a server? | `git log --stat` of the commit lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The one state is a React `useState` of one ticket (ConcertTicket.tsx:257) | PASS |

## Blocking findings

None.

## Non-blocking findings

- A02 — A poster that replaces a failed one keeps the failed look, with its margin, until it has loaded. Row 49 says a poster still downloading touches its edges.
- B05 — The test that holds the margin of a failed poster has a name that speaks only of the host and the sideways layout.

## Notes

- The sizes row 49 calls measured were not measured here. They stand if the browser report of this round agrees.

## Verdict: PASS
