# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: f6b45325e2fe8b1849d31c3779b361a1754ec92b
- Run at: 2026-12-25T05:23:23Z
- Round: 1
- Reviewed: 65ab5c1146c022ec34d566737c54055b1978e23f
- Touched workspaces: `@borso-app/pragma`, its site only

One defect blocks. On the page that edits a song, on a phone with its keyboard open, the first press on "Enregistrer" is lost (D03). The commit introduced it with the new `focusout` listener.

This round reads one commit, `65ab5c114`, the revision made since the report of 2026-12-25 02:47, which passed. It changes no line of this spec. It amends behaviours 33 and 44 of `screens-fit`, so the claims come from those amendments, from the commit message, and from behaviour 8 of `december-quality-pass`, which the changed adapter can break. The files come from the diff. The other rows of the specs stand in the earlier reports.

3 claims routed to /visual-validation; out of scope for this report. They are: the notes stand side by side and the labels beside their button on a phone under 840 px with a line at the top, a phone under 752 px with one is a low screen, and practice mode offline does not scroll on a phone with a notch. A01 to A03 give the built CSS and one browser measure.

`S` is `apps/pragma/site/src`. The browser runs used the local app of this worktree, with its own database, and Chromium with touch. An open keyboard was modelled by a shorter viewport, which is what `interactive-widget=resizes-content` in `apps/pragma/site/index.html:7` asks for. No real phone was used. Every probe is removed from the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 33 and 44 of `screens-fit` | spec amended after the plan; files taken from the diff | the 9 changed files under `S` | `git diff f6b45325e...HEAD -- apps` | PASS |
| A01 | 33 of `screens-fit` | "On a screen under 768 px high, or a phone under 840 px with a line at the top, they stand side by side on one line each" | S/styles/tokens.css:38 to 47, S/components/organisms/PracticeCurrentSong.tsx:33, S/components/molecules/ReadableText.tsx:20 | `@media (width < 40rem) and (height < 52.5rem) { html:has([data-top-strip]) & {`. 52.5rem is 840 px. The built CSS holds `.compact-screen\:grid`, `\:grid-flow-col` and `\:line-clamp-1` under both conditions | PASS |
| A02 | 33 of `screens-fit` | "or on a phone under 752 px with one, a screen is low" | S/styles/tokens.css:53 | `@media (height < 44rem), (width < 40rem) and (height < 47rem) {`. 47rem is 752 px. Present in the built CSS for each `short-screen` class | PASS |
| A03 | commit message | Practice mode fits offline on a phone with a notch | same | Browser, insets of 50 and 34 px, two long notes, offline, at 360 and 375 wide, heights 740, 751, 752, 768, 784, 812, 839, 840 and 852. The page scrolls 0 px at each. With the two new conditions taken out, it scrolls 18 px at 768 and 2 px at 784 | PASS |
| A04 | commit message | "The header is measured again when a typed field loses focus" | S/lib/page-header-room.adapter.ts:45 | `document.addEventListener('focusout', writeHeight);`. It does so, and D03 and D04 say what it breaks | PASS |
| A05 | 44 of `screens-fit` | "One all in capitals, or of wide letters without a space, takes more room and counts as a longer name" | none | A definition of what the fit is judged on. No code follows from it | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 9 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed source files | one `as const`, S/components/molecules/ReadableText.tsx:22 | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `RoundAction`, `ReadableText`, `PracticeCurrentSong`, `design-tokens.utils`, `page-header-room.adapter` and `tokens.css` read in full. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding besides B05 | PASS |
| B05 | Commit message: "the class-name gate exempts 'border-box' only as the box option of an observer" | S/lib/design-tokens.utils.ts:106, run in a temporary test | `const OBSERVED_BOX_OPTION = /(?<=\bbox: [^'\n]*)'border-box'/u;` also crosses a comma. `{ box: null, className: 'border-box' }` and `{ box: size, className: 'border-box' }`, each on one line, give `[]` where `['border-box']` is expected. The test at S/lib/design-tokens.utils.test.ts:182 has the same case with a line break only, which passes. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed f6b45325e2fe8b1849d31c3779b361a1754ec92b --coverage --reporter=verbose` | 0, 64 files, 762 tests. It ran `page-header-room.adapter.test.ts`, `design-tokens.utils.test.ts`, `ReadableText.test.tsx` and `PracticeModePage.test.tsx`. Coverage is 100 % on the two files it measured | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |
| C04 | @borso-app/pragma | `pnpm exec vite build` into the scratchpad | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 33 of `screens-fit`: a header that leaves less than 220 px is marked once the typed field loses the focus, and a focused checkbox does not hold it back | "lets a header that leaves the list no room scroll away, but not while one types in it", S/lib/page-header-room.adapter.test.ts:92, `field.blur(); expect(isScrolledAway()).toBe(true);` (116 and 117), and `toBe(true)` with a focused checkbox (123). Red probes: without the listener 117 fails, with the old selector 123 fails, without the removal of the listener 119 fails | PASS |
| D02 | 33 of `screens-fit`: the notes give way on a short screen | "practice mode", S/routes/sessions/PracticeModePage.test.tsx:190, `expect(notes?.classList.contains('compact-screen:grid-flow-col')).toBe(true);`. It holds the classes. jsdom has no layout, so the heights are routed | PASS |
| D03 | 8 of `december-quality-pass`: "The first press on a control while a field has the focus reaches that control" | No test covers a press in a header that becomes too tall. **Failing case:** `/catalog/:id/edit`, phone of 360 x 664, type one letter in the first field, the keyboard opens and leaves 374 px, scroll to 152, tap "Enregistrer" in the pinned header. The press takes the focus from the field, `focusout` marks the header (374 - 161 = 213, under 220), and the header jumps to -152 before the finger is up. Events read: `mousedown:Enregistrer`, `focusout:INPUT`, `mouseup:LABEL`, `click:SECTION`. No request leaves, the page stays, and the button is off the screen. Same at 320 x 568 with 340 px left. With the adapter of `f6b45325e` in the same runs, the click reaches the button, one write leaves and the page of the song opens. Introduced: this branch, S/lib/page-header-room.adapter.ts:45 | FAIL (blocking) |
| D04 | The header is not marked "while one types in it", as the title of S/lib/page-header-room.adapter.test.ts:92 says | None goes from one field to the next. **Failing case:** same page and size, move the focus from the first field to the second. At `focusout` no field holds the focus yet, so the guard at S/lib/page-header-room.adapter.ts:20 lets the mark through. The header goes from 0 to -152 with "Enregistrer" while the member types in the second field. With the adapter of `f6b45325e` it stays at 0. Same cause as D03. Non-blocking alone, because behaviour 33 lets a header that tall scroll away | FAIL (non-blocking) |
| D05 | The class gate still refuses `border-box` in a ternary and as a second argument | "leaves out the box a resize observer measures, and no class of the same name", S/lib/design-tokens.utils.test.ts:168, `expect(listTokenUtilityCandidates(classes)).toEqual(['border-box']);` (184). Red probe with the old expression: it fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git log f6b45325e2fe8b1849d31c3779b361a1754ec92b..HEAD --stat` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- D03 — on the song edit page with the keyboard open, the first press on "Enregistrer" is lost, because the header scrolls away between the press and the release.

## Non-blocking findings

- B05 — the class check misses `border-box` after a comma on the line of a `box:` option.
- D04 — the header with "Enregistrer" scrolls away when the member goes from one field to the next.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- D03 needs a header that crosses the limit while the keyboard is open, on a screen still taller than wide. With the 161 px of the song edit header at 360 wide, that is 361 to 380 px left. A line at the top widens it by its height. Wider than tall, the header already scrolled away before this commit.
- The commit message says "a phone of 812 px scrolled a few pixels offline". With the two new conditions taken out, 812 scrolled 0 px here, with two notes and seeded names, and the visual report of 02:47 also reads 0 from 786 up. Which names or insets gave the scroll at 812?
- Behaviour 44 now leaves names in capitals out of the promise, where the version before included them, after three screens failed on them. Did the operator accept that? Nothing in the commit says who decided it.

## Verdict: FAIL
