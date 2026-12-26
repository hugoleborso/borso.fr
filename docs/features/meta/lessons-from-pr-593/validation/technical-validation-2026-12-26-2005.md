# Technical validation — Friction inventory of PR #593

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep
- Plan: none, by design for a sweep
- Branch: claude/lessons-from-pr-593
- Base: 4c548e48fa7a57a8fee3ede520877071c08336e5
- Run at: 2026-12-26T20:00:59Z
- Round: 1, on the revision made since [the 19:41 report](./technical-validation-2026-12-26-1941.md)
- Reviewed: d6f0ba90b45e89052974ec194c601931ee9832be
- Touched workspaces: @borso-app/pragma, documents

This report reads one commit, `d6f0ba90b`, the diff since `4c548e48f`. The 19:41 report was a second round that passed, so this revision starts a first round. It covers row 50 and the new text of behaviour 5 in the poster spec, [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md). The other rows stand in the earlier reports and are left out. 3 use cases routed to /visual-validation; out of scope for this report. Nothing was measured in a browser here. The commit message dismisses no finding.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 50 | "A removed [...] poster gives the frame back" | apps/pragma/site/src/components/organisms/ConcertTicket.tsx:258 | `if (concert.posterUrl === null && isPosterLoaded) setPosterLoaded(false);`. The reset runs while the concert has no poster, so the next one starts at `loading: POSTER_FRAME` | PASS |
| A02 | 50 | "A [...] failed poster gives the frame back" | ConcertTicket.tsx:279 | `onError={() => { setPosterLoaded(false); setFailedPosterUrl(concert.posterUrl); }}`. Both looks left, `failed` and `loading`, spread `POSTER_FRAME` | PASS |
| A03 | 50, and A02 of the 19:41 report | A poster that replaces a failed one no longer loads inside a margin | ConcertTicket.tsx:259 | `const awaitedLook = failedPosterUrl === concert.posterUrl ? 'failed' : 'loading';`. The failure belongs to one address, and an upload draws a new random file name (`buildPosterObjectKey`), so the next poster has another address | PASS |
| A04 | 50 | "a loading picture keeps its proportions inside it" | ConcertTicket.tsx:65 | `'object-contain ticket-stacked:w-full …'` in `POSTER_FRAME.poster`, which only `loading` and `failed` use. The rule is there; its look is routed (D05) | PASS |
| A05 | Poster spec, behaviour 5 | "Once a poster has loaded, the ticket keeps the poster's width while a member's next one loads" | ConcertTicket.tsx:260 | `STACKED_WIDTH_CLASS[isPosterLoaded ? 'loaded' : awaitedLook]`. Only a failure or a null address clears `isPosterLoaded`, so a change from one address to another keeps `ticket-stacked:w-fit` | PASS |
| A06 | Commit | The class string joined in the `date` look changes nothing | ConcertTicket.tsx:110 | `' ' + 'ticket-split:min-h-…'` became `' ticket-split:min-h-…'`, the same string | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the two changed `.tsx` files | exit 0. `oxfmt --check` exits 0 too | PASS |
| B02 | No type assertion, no `any` | `grep -nwE 'any\|as [A-Za-z]+'` over the same files | Only `as const` | PASS |
| B03 | Types and build | `pnpm --filter @borso-app/pragma run typecheck`, then `run build` | exit 0 for both | PASS |
| B04 | Document gates | moments, negative claims, English, media, dated records, spec records, named paths, coupled lists, knowledge triggers, stylesheet contents, Tailwind classes, document links, `scripts/kaizen.sh balance` | all exit 0. Balance: added 264, removed 264 | PASS |
| B05 | Standards checklist: "a test name states the behaviour and the condition" (10-testing), B05 of the 19:41 report | `ConcertTicket.test.tsx` read in full | The one test is now six, each named for what it asserts, for example `it('gives a margin to a poster that failed, and to no poster still loading'` at ConcertTicket.test.tsx:52 | PASS |
| B06 | Standards checklist, the other bullets | `ConcertTicket.tsx` read in full, against blueprint `organism-presentational` | No finding. The state is local view state, no effect is used, and the three looks stay in a lookup record | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 4c548e48fa7a57a8fee3ede520877071c08336e5 --coverage --reporter=verbose` | 0 (10 files, 392 tests, among them `ConcertTicket.test.tsx`, `ConcertsLandingPage.test.tsx` and `screens-fit-safari.test.tsx`) | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |

The commit adds or changes no `*.utils.ts`.

## D. Test coverage of spec

Each probe changed `ConcertTicket.tsx`, ran `ConcertTicket.test.tsx`, and was put back.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A poster added after another was removed gets the frame | `it('gives the frame to a poster added after another was removed')` at ConcertTicket.test.tsx:71, line 76: `expect(hasFrameWidth()).toBe(true)`. Probed: without the reset on a null address, line 76 fails | PASS |
| D02 | A poster that fails gives the frame back, also to the one after it | `it('gives the frame to a poster that replaces one that failed after another loaded')` at ConcertTicket.test.tsx:79, line 85: `expect(hasFrameWidth()).toBe(true)`. Probed: without `setPosterLoaded(false)` in `onError`, line 85 fails | PASS |
| D03 | A failed poster has the margin, and the one that replaces it does not | `it('gives a margin to a poster that failed, and to no poster still loading')` at ConcertTicket.test.tsx:52, lines 59 and 61: `expect(hasMargin()).toBe(true)`, then `toBe(false)` after the replacement. Probed: with a failure that outlives its address, line 61 fails | PASS |
| D04 | The ticket keeps the loaded poster's width while the next one loads | `it('keeps the width of the poster on screen while the next one loads')` at ConcertTicket.test.tsx:63, line 68: `expect(hasFrameWidth()).toBe(false)`. Probed: without `onLoad`, line 68 fails | PASS |
| D05 | A tall poster partly received is neither cropped nor stretched, with a black band on each side | Layout in a browser. No unit test fails when `object-contain` is removed (probed) | routed to /visual-validation |
| D06 | A wide poster partly received takes its own height | Layout in a browser | routed to /visual-validation |
| D07 | The ticket no longer shrinks to 40 px | Layout in a browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state on a server? | `git log --stat` of the commit lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`. The only state is two React `useState` of one ticket (ConcertTicket.tsx:256 and 257), and `ConcertsLandingPage.tsx:33` keys the card by concert, so one concert's state never reaches another | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The sizes row 50 calls measured were not measured here. They stand if the browser report of this round agrees.
- Question: row 49 still says a poster still downloading "keeps touching its edges". Behaviour 5 now gives a tall one a black band on each side until it has loaded. Row 50 says so in the same table, so should row 49 point to it?
- Question: the operator asked for no black bands around the poster. The band of a tall poster half received lasts only while it downloads, and replaces a stretched picture. Does the pull request tell him?

## Verdict: PASS
