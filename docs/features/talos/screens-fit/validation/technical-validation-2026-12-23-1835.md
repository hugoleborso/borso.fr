# Technical validation — Every Talos screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea
- Run at: 2026-12-23T18:42:00Z
- Round: 1
- Reviewed: 84be9767e96fa0e45718d65b4151732fa182f978
- Touched workspaces: @borso-app/talos

Only behaviour 19 changed in the spec, so the rows cover its amended bullets. The pragma change in the range has its own review.

6 use cases routed to /visual-validation; out of scope for this report. They are the wrapped code, the broken table words, the line left in a cut card, the size of the text in the viewer, the code and tables that move sideways in the viewer, and the 600 px line on a desktop. Category A still measured some of them, because the diff had to be checked against the spec.

Paths are under `apps/talos/site/src/`. "Probe" means the `vite build` of the reviewed commit, opened in Chrome by a Playwright script against the local API, with long texts put into the API answers at the network. Nothing was written to the database. Sizes were 375 x 550, 375 x 600, 375 x 667, 1280 x 550 and 1280 x 720 unless a row names others.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B19 | "The cut never ends on an empty line" | lib/clipped-text.adapter.ts:8, :16 | `const WRITTEN_LINE = /\S.*/g;` then `range.toString().matchAll(WRITTEN_LINE)`: only written lines are measured | PASS |
| A02 | B19 | "A quote or a code block that fits is shown with its whole box" | lib/whole-lines.core.ts:14 | `const bottoms = [...lines.map((line) => line.bottom), ...boxBottoms];` then `bottoms.filter((bottom) => bottom <= room)` | PASS |
| A03 | B19 | "A cut card shows at least one line, from 550 px high" | components/organisms/DraftView.tsx:73 | `<div className="flex flex-col shrink-0 max-h-18">` keeps two lines of subject at every height, while the title of a proposal and of a todo now shrinks. Failing case, probe: the seeded draft `2026-12-23-audit-0` with a third seeded recipient, Jean-Baptiste Lemonnier, at 375 x 568. The text box is 10 px high and the message card is drawn empty above its chevron. At 375 x 550 the box is 0 px. A subject of 16 characters does not save it at 550: the box is 16 px and 3 px of it show | FAIL (blocking) |
| A04 | B19 | The same, on a proposal and a todo, "so a long title above it takes fewer lines on a small screen" | components/molecules/ProposalCard.tsx:49, components/organisms/TodoDetail.tsx:112 | `max-h-[clamp(3rem,calc(var(--screen-frame-height)-25.5rem),9rem)]`. Probe with a title of 297 characters: at 550 high the proposal shows 1 line of title and at least 1 of text, the todo 2 and 1. At 667 both show 5 lines of title and at least 2 of text | PASS |
| A05 | B19 | The same, on a memory page and a commitment | components/organisms/BrainPageView.tsx:118, CommitmentDetail.tsx:52 | `max-h-18`. Probe with a title of 297 characters at 375 x 550: at least 5 lines on the commitment, and at least 1 on the page with six more front matter chips | PASS |
| A06 | B19 | "A title the page cuts at two lines has the same chevron and opens whole in the viewer" | components/organisms/BrainPageView.tsx:119, CommitmentDetail.tsx:53 | `<LongText title={titleText} titleLine={<MarkdownHeading …/>}`. Probe on the memory page: 2 whole lines, the chevron under them, and the viewer holds the 297 characters | PASS |
| A07 | B19 | "In a card, code wraps its lines" | components/atoms/MarkdownContent.tsx:25 | `not-in-data-text-viewer:[&_pre]:whitespace-pre-wrap`. Probe: no code block wider than its box in a card | PASS |
| A08 | B19 | "a table too wide breaks its words, so nothing moves sideways" | lib/clipped-text.adapter.ts:37, components/atoms/MarkdownContent.tsx:28 | `table.toggleAttribute(TOO_WIDE_ATTRIBUTE, table.scrollWidth > table.clientWidth)` with `[&_table[data-too-wide]]:wrap-anywhere`. Probe: a table of 5 columns with web addresses fits the card at 375 and 1280. About 14 columns is an accepted limit | PASS |
| A09 | B19 | In the viewer, "a table [keeps] its words. Both move sideways" | lib/clipped-text.adapter.ts:36 | The attribute is set only on the tracked card. Probe: the table in the viewer has no `data-too-wide`, and is 686 px wide in a box of 335 | PASS |
| A10 | B19 | "The text is 17 px high on lines of 28 px", for a page title in the viewer | components/atoms/MarkdownHeading.tsx:13 | `text-heading in-data-text-viewer:text-reading`. Probe: 17 px, 28 px, weight 400 | PASS |
| A11 | B19 | The same, for the subject of a draft in the viewer | components/organisms/DraftView.tsx:76 | `<h1 className="m-0 text-heading text-ink wrap-anywhere">` lacks the class its siblings have. Failing case, probe: a subject of 297 characters opened in the viewer reads 17 px on lines of 24 px, weight 700. Introduced: pre-existing. Fix size: one line | FAIL (non-blocking) |
| A12 | B19 | "it stops at the end of a whole line" | lib/clipped-text.adapter.ts:41 | Holds for prose, headings, quotes and tables in the probe. Failing case: at 375 x 667 and pixel ratio 1, the first page with a code block opened in a fresh browser. The cut is computed before the monospace font is in, and nothing measures again after it. The end is at 517 where the last line ends at 518, and a resize corrects it. It was not seen at pixel ratios 2 and 3. Introduced: inferred pre-existing, since the measure ran at the same moments before | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 15 changed Talos files | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | the lint run above, and the diff read in full | no type assertion and no `any` in the added lines | PASS |
| B03 | Standards checklist | the 8 changed source files read in full against the `reviewer` bullets; no `VOCABULARY.md` or `INVARIANTS.md` changed | No finding. The frame height is still built on `svh`, and no visible text was added | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea --coverage --reporter=verbose` | 0. 19 files and 187 tests passed, coverage 100 %. The run names `clipped-text.adapter.test.ts`, `whole-lines.core.test.ts`, `MarkdownContent.test.tsx`, `ProposalCard.test.tsx`, `BrainPageView.test.tsx`, `CommitmentDetail.test.tsx` and `TodoDetail.test.tsx` | PASS |
| C02 | @borso-app/talos | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh c4a4b2bd58b791bd094dd37ab2dcaa4f07d6b9ea apps/talos` | 0. 68 mutants killed, 1 timed out, 0 survived. The gate that failed the last review passes | PASS |
| C04 | @borso-app/talos | each `*.utils.ts` has a sibling test | a search of `apps/talos` found none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The cut never ends on an empty line | `it('never ends on an empty line, nor on a line of spaces')` at lib/clipped-text.adapter.test.ts:79; `expect(element.style.clipPath).toBe('inset(0px 0px 76px)')` at :90 | PASS |
| D02 | A quote that fits is shown with its whole box | `it.each(['blockquote', 'pre'])('shows a %s that fits down to the bottom of its box')` at lib/clipped-text.adapter.test.ts:93; `toBe('inset(0px 0px 52px)')` at :105 | PASS |
| D03 | A code block that fits is shown with its whole box | The `pre` case of the same test, same assertion; and `expect(selectWholeLinesHeight(LINES, [58], 70)).toBe(58)` at lib/whole-lines.core.test.ts:29 | PASS |
| D04 | A cut card shows at least one line, from 550 px high | routed to /visual-validation. The height rule of a proposal and of a todo is asserted by class at ProposalCard.test.tsx:47 and TodoDetail.test.tsx:135. No test names the draft, see A03 | routed to /visual-validation |
| D05 | A title cut at two lines opens whole, on a memory page | `it('opens a title cut at two lines whole in the viewer, above a short text that fits')` at components/organisms/BrainPageView.test.tsx:186; `expect(viewer.textContent).toBe('Serre')` at :197 | PASS |
| D06 | The same, on a commitment | `it('opens a title cut at two lines whole in the viewer when no text is under it')` at components/organisms/CommitmentDetail.test.tsx:149; `.textContent).toBe('Le devis Acme')` at :155 | PASS |
| D07 | In a card, code wraps its lines | routed to /visual-validation. The class is asserted at components/atoms/MarkdownContent.test.tsx:12 | routed to /visual-validation |
| D08 | A table too wide is the only one to break its words | `it('marks a table while its whole words do not fit, so only that one breaks them')` at lib/clipped-text.adapter.test.ts:108; `expect(table.hasAttribute(TOO_WIDE_ATTRIBUTE)).toBe(true)`, then `toBe(false)` once it fits | PASS |
| D09 | The title is said once when the text is nothing but its title | `it('reads a title without a text whole in the viewer, and not a second time in its header')` in components/molecules/LongText.test.tsx; `expect(document.querySelector('dialog header')?.textContent).toBe('')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to a database or keep state? | `git diff <base>...HEAD --name-only -- apps/talos/api apps/talos/domain` prints nothing. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the two changed `lib/` modules prints nothing | PASS |

## Blocking findings

- A03: at 375 x 568 a draft to three people with long names shows an empty message card, where the spec asks for at least one line from 550 px high.

## Non-blocking findings

- A11: the subject of a draft opens in the viewer in bold on lines of 24 px, where the spec says 28.
- A12: the first code block opened in a fresh browser is cut 1 px into its last line at pixel ratio 1.

## Notes

- A long press inside the viewer of a title bubbles to the press handlers of the header or card that holds it, by reading `LongText.tsx` and `usePressGesture`. Should it open the action sheet there? The todo already did this before the range.
- A03 comes from the recipients as much as from the subject. Each recipient linked to a page takes a row 44 px high, so shrinking the subject alone may not free a line at 550.

## Verdict: FAIL
