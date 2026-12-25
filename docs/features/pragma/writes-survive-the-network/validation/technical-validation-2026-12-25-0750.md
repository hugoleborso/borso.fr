# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: 06d198224ebd23f005a6e33a844ecf1c824b9887
- Run at: 2026-12-25T08:10:22Z
- Round: 1
- Reviewed: 7d018fbe96e86dc96d226eb784d43fe292206295
- Touched workspaces: `@borso-app/pragma`, its site only

Nothing blocks. The three defects of the last visual report (D88, 33h, D90) and the scroll of D87 no longer show in the browser. One small finding remains, non-blocking: on a low computer the account page scrolls again where the version before did not.

This round reads one commit, `7d018fbe9`, the revision made since the report of 2026-12-25 06:34, which passed. It changes no line of this spec. It amends behaviour 33 of `screens-fit`, so the claims come from that amendment, from behaviour 30 of the same spec, and from the commit message. The files come from the diff. The other rows of the specs stand in the earlier reports.

3 claims routed to /visual-validation; out of scope for this report. They are layout claims: the room under the bottom buttons on a computer, the line at the top on the page of a song, and the side bar of a tablet with an inset. A02 to A05 give browser measures for them all the same.

`S` is `apps/pragma/site/src`. The browser runs used the local app of this worktree, with its own database, the full test data of the visual reports, and headless Chromium. The line at the top was the offline line only. The install offer and a refusal were not measured here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 33 of `screens-fit` | spec amended after the plan; files taken from the diff | the 8 changed files under `S` | `git diff 06d198224..HEAD -- apps` | PASS |
| A01 | 33 of `screens-fit` | "On a phone, a long title on any other page, the space around an empty state and the gaps of the page of a song and of the account shrink too" | S/components/molecules/EmptyState.tsx:13, S/components/organisms/SongDetail.tsx:105, S/components/organisms/AccountSettings.tsx:79, S/components/atoms/PageTitle.tsx:12 | `max-sm:short-screen:py-4`, `max-sm:short-screen:gap-1 max-sm:short-screen:pt-1`, `max-sm:short-screen:gap-2 max-sm:short-screen:py-2`. Computed at 375 x 667, without a line then offline: empty state 32 then 16 px, song gap 8 then 4, account gap 12 then 8. At 1280 x 600 the empty state stays 32 and the account gap 12. This settles A05 of the last report, because the spec now names phones only | PASS |
| A02 | 30 of `screens-fit`, D88 | "on a computer the room kept for the bottom buttons was 4 px lower than the buttons" | S/components/atoms/BottomActions.tsx:14 | `lg:h-24 lg:in-data-fits-screen:h-20`. Browser at 1280 x 720, 1024 x 768 and 1440 x 900, scrolled to the end: the last card ends 12 px above the button on Morceaux, Bars, Améliorations and Inspirations, and 4 px above the group of two buttons on the order of a setlist. At 80 px, 16 less, each would be covered by 4 px or more | PASS |
| A03 | same | The 16 px added start no scroll on a page that had none | same | Same three sizes, 28 addresses: with the room forced back to 80 px, no page goes from 0 px to a scroll. The pages that scroll were already scrolling | PASS |
| A04 | 33 of `screens-fit`, 33h and D90 | "On a computer under 768 px high, one line at the top never starts a scroll on the page of a song, nor on practice mode from 608 px high". The header no longer covers the line | S/components/organisms/SongDetail.tsx:105 | `computer-with-strip:gap-2 computer-with-strip:pt-2`. Info, Liens and Notes at 640, 1024 and 1280 wide, 16 heights from 553 to 767, usual names and names of 57 to 60 characters. Offline the page never scrolls more than without the line. Info at 1280 x 565 goes from 16 to 1 px, Liens at 577 from 40 to 25. Practice mode offline scrolls 0 px at each of them. The header and the line meet at 0 px in every case, never -4 | PASS |
| A05 | commit message, D87 | "the side bar counts the inset of a tablet once" | S/components/organisms/AppShell.tsx:50 | `top-[calc(var(--failure-notice-height,0px)+var(--top-inset))] hidden h-[calc(var(--screen-height)-var(--top-inset))]`. With an inset of 24 px at 1180 x 820 and 1024 x 768, Compos, Compte and Groupe scroll 0 px, and 24 px with the old height put back. The bar runs from 24 to the bottom of the screen. Without an inset nothing changes at 1280 x 720 | PASS |
| A06 | commit message, B05 | "the class-name gate reads one line for the box option. A box option chosen by a call with two arguments is reported" | S/lib/design-tokens.utils.ts:106 | `[^',\n]*`. Run on its own: `{ box: size });` followed on the next line by `e.className = 'border-box';` is reported, and so is `{ box: isWide(a, b) ? 'border-box' : 'content-box' }`. The one real use in the site, S/lib/page-header-room.adapter.ts:42, `{ box: 'border-box' }`, is still left out | PASS |
| A07 | commit message, B04 | "the screen height module names the blueprint it follows" | S/lib/whole-screen.adapter.ts:7 | `// @FollowsBlueprint browser-edge-module`, whose usage is "the one module that owns a browser system a React tree cannot hold". The module holds the height of the window outside React | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the 7 changed source files | `as const` only, S/components/organisms/AccountSettings.tsx:30 and 37 | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/pragma` | exit 0 | PASS |
| B04 | Standards checklist, `docs/standards/05-frontend-architecture.md`: "checks both product invariants on every screen a change touches" | S/components/organisms/AccountSettings.tsx:79, `max-sm:short-screen:gap-2 max-sm:short-screen:py-2` | **Failing case:** `/account` offline at 1280 x 640 scrolls 24 px, and 0 px with the gaps of the commit before put back. At 1280 x 655 it scrolls 9 px, and 0 before. At 1280 x 600 without a line it scrolls 27 px, and 0 before. The five tabs do the same. Non-blocking, because `screens-fit` promises 1280 x 720, where the page scrolls 0 px offline too, and nothing is out of reach. The commit message names only the page of a song. Introduced: this branch, `7d018fbe9`. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 06d198224ebd23f005a6e33a844ecf1c824b9887 --coverage --reporter=verbose` | 0, 64 files, 769 tests. Coverage is 100 % on the two files it measured, `design-tokens.utils.ts` and `whole-screen.adapter.ts` | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The class gate reports a `border-box` written on the line after a `box:` option | "leaves out the box a resize observer measures, and no class of the same name", S/lib/design-tokens.utils.test.ts:168, with the case `"{ box: size });\n element.className = 'border-box';"` (183) and `expect(listTokenUtilityCandidates(classes)).toEqual(['border-box']);` (189). Red probe with the old expression: line 189 fails | PASS |
| D02 | 30 of `screens-fit`: on a computer the last card ends above the buttons | routed to `/visual-validation`. jsdom has no layout. No test holds the class either: with `lg:h-20` put back, the 4 tests of S/components/organisms/AppShell.test.tsx pass. A02 gives the measures | routed to /visual-validation |
| D03 | 33 of `screens-fit`: a line at the top starts no scroll on the page of a song, and its header does not cover it | routed to `/visual-validation`. A04 gives the measures | routed to /visual-validation |
| D04 | D87: a tablet with an inset at the top does not scroll a page that fits | routed to `/visual-validation`. A05 gives the measures | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat 06d198224..HEAD` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no module-level state added | PASS |

## Blocking findings

None.

## Non-blocking findings

- B04 — the account page scrolls on a computer under 608 px high, or offline at 640 and 655 px high, where the commit before did not.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- With the longest names and no line at the top, Info at 1280 x 565 now scrolls 16 px, where the visual report of 06:34 read 0. Behaviour 33 allows it, because the page scrolls when the room left is too low.
- The class gate still leaves out a `border-box` written after a `box:` option on the same line, as in `observe(e, { box: size }); e.className = 'border-box';`. No file of the site has it. Does the formatter always split those two statements?
- The line of Morceaux that says no song matches a search is not the shared empty state. It keeps its 32 px on a low phone. Is it meant to count as an empty state in behaviour 33?

## Verdict: PASS
