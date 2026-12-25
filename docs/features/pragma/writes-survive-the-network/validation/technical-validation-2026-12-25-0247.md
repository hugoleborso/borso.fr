# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: f1ab7eb3ca8bdf5b46be1bc90e828640c0643789
- Run at: 2026-12-25T02:56:00Z
- Round: 1
- Reviewed: f6b45325e2fe8b1849d31c3779b361a1754ec92b
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads one commit, `f6b45325e`, the revision made since the report of 2026-12-24 23:26, which passed. The commit is layout. It changes no line of this spec. It amends behaviours 33 and 44 of `screens-fit`, so the claims below come from those amendments and from the commit message, and the files from the diff. The other rows of the specs stand in the earlier reports.

4 claims routed to /visual-validation; out of scope for this report. They are: the header of practice mode neither cuts the line at the top nor leaves a gap above it, the headers of the vote and of practice mode do not cover that line on a computer, the songs of the home page can be read under a long setlist name at 320 x 568, and a long name made of words, in capitals too, fits. The headers were measured in a browser for A01, A02 and D04 only.

`S` is `apps/pragma/site/src`. The browser measures ran on the seeded local app, with setlist names rewritten in the answers. No row was written. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 33 and 44 of `screens-fit` | spec amended after the plan; files taken from the diff | the 10 changed files under `S` | `git diff f1ab7eb3c...HEAD -- apps` | PASS |
| A01 | 33 of `screens-fit` | "So does a pinned header on a phone that leaves less than 220 px between it and the bottom of the screen" | S/lib/page-header-room.utils.ts:14, S/lib/page-header-room.adapter.ts:27, S/components/molecules/PinnedHeader.tsx:14 | `const room = heights.screenHeight - heights.noticeHeight - heights.headerHeight;` then `return room >= LEAST_ROOM_UNDER_HEADER;`, and `header-scrolls-away:absolute`. Browser, home page at 375 x 553: header 304 px, room 249 px, `position: fixed`. With a refusal of 45 px, room 204 px, `position: absolute` | PASS |
| A02 | 33 of `screens-fit` | "such as the home page at 320 x 568 under a long setlist name" | same | Browser, 320 x 568: header 396 px with a name of 60 characters, `position: absolute`. It is 356 px with the seeded name "Set principal", so the header scrolls away there too | PASS |
| A03 | 33 of `screens-fit` | What sticks under the header follows it when it scrolls away | S/styles/tokens.css:257 to 261 | `:root[data-tall-header] { --below-page-header: var(--failure-notice-height, 0px); }` under `@media (width < 64rem)`. The built CSS holds it after the general rule | PASS |
| A04 | commit message | "The room kept for a pinned header follows its padding too" | S/lib/page-header-room.adapter.ts:43 | `observer?.observe(element, { box: 'border-box' });` | PASS |
| A05 | commit message | "The headers of the vote and of practice mode no longer cover that line on a computer" | S/routes/setlists/SetlistVotePage.tsx:174, S/components/organisms/PracticeHeader.tsx:33 | `lg:mt-0` and `short-screen:lg:mt-0` remove the negative margin where the page has no padding above. Both classes are in the built CSS, after `lg:-mt-[calc(...)]`. The result on screen is routed | PASS |
| A06 | 44 of `screens-fit` | "A name is made of words, in capitals too. One of 60 wide letters without a space, such as W, counts as a longer name" | none | A definition of what the fit is judged on. No code follows from it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 10 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed source files | only three `as const`, in `SetlistVotePage.tsx` | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `PinnedHeader`, `PracticeHeader`, `design-tokens.utils`, `page-header-room.adapter`, `page-header-room.utils`, `SetlistVotePage`, `VotePage` and `tokens.css` read in full. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding besides B05 | PASS |
| B05 | Commit message: "The same word in a class attribute is still refused" | S/lib/design-tokens.utils.ts:106, run in a temporary test | `const OBSERVED_BOX_OPTION = /(?<![=([{] ?)'border-box'/u;` drops the word after any other character. `className={isWide ? 'border-box' : null}` and `className={composeClassName('flex', 'border-box')}` both give `[]`, where `['border-box']` is expected. Both were reported before this commit. Matching `box: 'border-box'` would exempt the option alone. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed f1ab7eb3ca8bdf5b46be1bc90e828640c0643789 --coverage --reporter=verbose` | 0, 58 files, 707 tests. It ran `page-header-room.utils.test.ts`, `page-header-room.adapter.test.ts`, `design-tokens.utils.test.ts`, `PageHeader.test.tsx`, `PracticeModePage.test.tsx`, `SetlistVotePage.test.tsx`, `VotePage.test.tsx` and `HomePage.test.tsx`. Coverage is 100 % on the three files it measured | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |
| C04 | @borso-app/pragma | `pnpm exec vite build` into the scratchpad | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 33: the limit is 220 px, with the line at the top counted | "holds while a row of the list stays whole between the header and the buttons", S/lib/page-header-room.utils.test.ts:5, `expect(hasRoomForList({ headerHeight: 292, noticeHeight: 57, screenHeight: 568 })).toBe(false);` (7), and `true` at 291 (6) | PASS |
| D02 | 33: the header is marked when it, the line at the top or the screen changes size, and unmarked when it leaves | "lets a header that leaves the list no room scroll away, but not while one types in it", S/lib/page-header-room.adapter.test.ts:92, `expect(isScrolledAway()).toBe(true);` once the notice of 57 px comes and again after the resize to 301, `toBe(false)` once each leaves | PASS |
| D03 | The room follows the padding of the header | "follows the header when it grows, by its padding alone too, and frees the room once it leaves", S/lib/page-header-room.adapter.test.ts:42, `expect(observe).toHaveBeenCalledWith(header, { box: 'border-box' });` (58) | PASS |
| D04 | 33: a header that leaves less than 220 px scrolls away once the member no longer types | none. The guard at S/lib/page-header-room.adapter.ts:20 returns while a field holds the focus, and nothing computes again when the focus leaves. Temporary test: screen of 568, header of 300, a field focused, a notice of 57 comes, the field loses the focus. `data-tall-header` is absent, where the room is 211 px. It stays so until a resize of the window, the header or the notice. Non-blocking because no screen measured gets there with one refusal: at 320 x 568 the tallest header with a field in its page is 209 px (the vote, locked), and needs more than 139 px of notice. The home page is tall and holds checkboxes, but its ticked row leaves the list and the focus with it, and the header was marked in the browser | FAIL (non-blocking) |
| D05 | The marked header leaves the screen with the page | routed to /visual-validation. jsdom has no layout, and no unit test names the class `header-scrolls-away` | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat f1ab7eb3ca8bdf5b46be1bc90e828640c0643789...HEAD` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B05 — the class check no longer sees `border-box` in a ternary or as a second argument, which the commit message says it still refuses.
- D04 — a header that becomes too tall while a field holds the focus is not marked when the focus leaves, only at the next resize.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The height of the screen is read from `document.documentElement.clientHeight` at each resize. If Safari changes it when its toolbar collapses, a header close to the limit would go from scrolled away to pinned during a scroll. Has it been seen on an iPhone? Headless Chromium has no such toolbar, so nothing here answers.
- `TYPED_FIELD` matches every `input`, so a focused checkbox or radio holds the decision back as a text field does. Is that wanted? `while-typing` in `tokens.css` leaves them out.
- Behaviour 44 now sets names of 60 wide letters without a space outside the promise. Did the operator accept that narrowing? Nothing in the commit says who decided it.

## Verdict: PASS
