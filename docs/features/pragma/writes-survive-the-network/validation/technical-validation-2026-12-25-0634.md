# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: f6b45325e2fe8b1849d31c3779b361a1754ec92b
- Run at: 2026-12-25T06:46:46Z
- Round: 2
- Reviewed: 06d198224ebd23f005a6e33a844ecf1c824b9887
- Touched workspaces: `@borso-app/pragma`, its site only

Nothing blocks. The press on "Enregistrer" that round 1 lost now reaches the button, in the same browser runs. Three small findings remain, all non-blocking.

This round reads one commit, `06d198224`, which is `git diff 65ab5c1146c022ec34d566737c54055b1978e23f..HEAD`. It changes no line of this spec. It amends behaviours 30 and 33 of `screens-fit`. It also carries scope that round 1 never read: the room under the bottom buttons, long titles, empty states, the page of a song and the account. Categories A and D walk those files, with the claims taken from the amendments and the commit message. The other rows of the specs stand in the earlier reports.

3 claims routed to /visual-validation; out of scope for this report. They are: the sketch page does not scroll with one line at the top, the page of a song and the account fit with long names and the install offer, and nothing scrolls on a phone with a notch from 693 px up. A02 to A05 give browser measures for the first two, taken with the offline line and not with the install offer. The third was not measured here.

`S` is `apps/pragma/site/src`. The browser runs used the local app of this worktree, with its own database, and Chromium with touch. An open keyboard was modelled by a shorter viewport. No real phone was used. Every probe is removed from the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 30 and 33 of `screens-fit` | spec amended after the plan; files taken from the diff | the changed files under `S` | `git diff 65ab5c114..HEAD -- apps` | PASS |
| A01 | commit message | "It now keeps the height of the screen without the keyboard" | S/lib/page-header-room.utils.ts, `keepScreenWithoutKeyboard`; S/lib/whole-screen.adapter.ts:8 | `isTyping && current.width === kept.width && current.height < kept.height; return isShrunkByKeyboard ? kept : current;`. Its `resize` listener is added when the module loads, so before the ones that mark the header | PASS |
| A02 | 30 of `screens-fit` | "A page keeps room for its bottom buttons once, never a second time under it" | S/components/organisms/AppShell.tsx:85 | `[&_:has([data-bottom-room])]:pb-0!`. Browser, sketch with four lanes, offline, at 375 x 667 and 360 x 667: the page scrolls 0 px, and 37 px with the old padding put back | PASS |
| A03 | same | The six pages that lost `pb-20` still end clear of their buttons | S/routes/compos/CompositionsPage.tsx:55, SketchPage.tsx:62, ImprovementsPage.tsx:150, InspirationsPage.tsx:77, SessionsPage.tsx:92, SetlistsPage.tsx:48 | Each of them always draws `<BottomActions>`, whose room is `h-16`, `lg:h-20`. In the browser at 375 x 667 and 1280 x 720, on each page that draws bottom buttons with the seeded data, the last text ends above them at the end of the scroll. The setlist, where the room is nested, ends at 513 for buttons at 531 | PASS |
| A04 | 33 of `screens-fit` | "the space around an empty state and the gaps of the page of a song and of the account shrink there too" | S/components/molecules/EmptyState.tsx:13, S/components/organisms/SongDetail.tsx:105, S/components/organisms/AccountSettings.tsx:79 | `short-screen:py-4`, `short-screen:gap-1 short-screen:pt-1`, `short-screen:gap-2 short-screen:py-2`. Computed at 375 x 667, without a line then offline: empty state 32 then 16 px, song gap 8 then 4, account gap 12 then 8. At 1280 x 600 the low values win over the `sm:` ones | PASS |
| A05 | 33 of `screens-fit` | "A long title on any other page [...] shrink there too", where a low screen is also a computer under 608 px high | S/components/atoms/PageTitle.tsx:12 | `long: 'text-title max-sm:short-screen:text-body max-sm:short-screen:leading-tight sm:text-display'`. On a phone it works: 19 px, then 16 px offline at 375 x 667. **Failing case:** the page of a song with a title of 60 characters at 1280 x 600 writes it at 30 px, the same as at 1280 x 720. The page scrolls 0 px there, so nothing breaks. The commit message says "on a low phone screen", which is narrower than the spec | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | D03, blocking: the first press on "Enregistrer" is lost with the keyboard open | `06d198224` S/lib/page-header-room.adapter.ts:24, `screenHeight: readScreenHeight()`. The `focusout` listener is gone. Same runs as round 1, `/catalog/:id/edit` at 360 x 664 with 374 px left (scrolled and not), 320 x 568 with 340, 360 x 740 with 440. Events read: `mousedown:Enregistrer`, `focusout:INPUT`, `mouseup:Enregistrer`, `click:Enregistrer`. One write leaves and the page of the song opens each time | PASS |
| R02 | D04, non-blocking: the header scrolls away when the member goes from one field to the next | `06d198224`, same cause. In the four runs the header stays at 0, fixed, with "Enregistrer" on the screen | PASS |
| R03 | B05, non-blocking: the class check misses `border-box` after a comma on the line of a `box:` option | `06d198224` S/lib/design-tokens.utils.ts:106. `{ box: null, className: 'border-box' }` and `{ box: size, className: 'border-box' }` now give `['border-box']`. B05 below names what the new expression misses | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 21 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed library files, `PageTitle` and `AppShell`, and the diff of the others | `as const` only | PASS |
| B03 | Types | `pnpm run typecheck` in `apps/pragma` | exit 0 | PASS |
| B04 | Standards checklist: `docs/standards/01-naming.md`, a marker says which blueprint the code copies | `scripts/blueprint.sh show ref-callback-browser-api` | S/lib/whole-screen.adapter.ts:7, `// @FollowsBlueprint ref-callback-browser-api`. That blueprint is a callback React calls with a node. `followWholeScreenHeight` takes no node and returns a reader. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B05 | The class-name gate leaves out `'border-box'` only as the box option of an observer | S/lib/design-tokens.utils.ts:106, run in a temporary test | `[^',]*` now crosses line ends, which the expression before did not. `observer.observe(element, { box: size });` followed on the next line by `element.className = 'border-box';` gives `[]` where `['border-box']` is expected. The other way round, `{ box: isWide(a, b) ? 'border-box' : 'content-box' }` is a real box option and is reported. No file of the site has either form today. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 65ab5c1146c022ec34d566737c54055b1978e23f --coverage --reporter=verbose` | 0, 63 files, 747 tests. It ran `whole-screen.adapter.test.ts`, `page-header-room.adapter.test.ts`, `page-header-room.utils.test.ts`, `design-tokens.utils.test.ts`, `PageTitle.test.tsx` and `AppShell.test.tsx`. Coverage is 100 % on the four files it measured | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The header stays while a keyboard is open, from field to field and after the field loses the focus | "holds it in place while a keyboard is open, until the keyboard has left", S/lib/page-header-room.adapter.test.ts:129, `second.blur(); expect(isScrolledAway()).toBe(false);` (142 and 143). Red probe: with the height read from the page directly, line 139 fails | PASS |
| D02 | The header still scrolls away when a notice or a small screen takes the room | "lets it scroll away, as soon as a notice or the screen takes the room", same file:111, `expect(isScrolledAway()).toBe(true);` (117 and 122) | PASS |
| D03 | The height kept is the one without the keyboard, until the screen turns or nobody types, and a checkbox opens no keyboard | "leaves out the keyboard a %s opens, until the screen turns or nobody types", S/lib/whole-screen.adapter.test.ts:37, `expect(readHeight()).toBe(664);` then `toBe(200)` and `toBe(374)`, and "takes a focused %s for no keyboard", line 57, `toBe(374)`. Red probes: without the typing check 7 tests fail, without the width check 3 fail | PASS |
| D04 | 30 of `screens-fit`: the room is kept once at any depth | "leaves the room of the tab bar to the buttons of a page that fits, so its last line can scroll clear of them", S/components/organisms/AppShell.test.tsx:110, `expect(main?.classList.contains('[&_:has([data-bottom-room])]:pb-0!')).toBe(true);`. It holds the class. jsdom has no layout, so the scroll is routed. Red probe with the old selector: it fails | PASS |
| D05 | 33 of `screens-fit`: a long title is smaller on a low phone screen | "writes a long title smaller on a low phone screen, and a usual one at its own size", S/components/atoms/PageTitle.test.tsx:11, `toBe(true)` (13) and `toBe(false)` (16). Red probe without the class: it fails | PASS |
| D06 | 33 of `screens-fit`: empty states, the page of a song and the account take less room on a low screen | routed to `/visual-validation`. A04 gives the computed values | routed to /visual-validation |
| D07 | The class gate reports `border-box` after a comma | "leaves out the box a resize observer measures, and no class of the same name", S/lib/design-tokens.utils.test.ts:186, `expect(listTokenUtilityCandidates(classes)).toEqual(['border-box']);`. Red probe with the old expression: it fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat 65ab5c1146c022ec34d566737c54055b1978e23f..HEAD` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file. The one module-level state added, S/lib/page-header-room.adapter.ts:14, is the height of the screen in one browser tab | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — a long title does not shrink on a computer under 608 px high, where the amended spec says it does.
- B04 — the new screen height adapter names a blueprint it does not follow.
- B05 — the class check misses a `border-box` written on the line after a `box:` option, and reports a real box option chosen by a call with two arguments.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The commit answers D85 of the visual report by a sentence in the spec, "judged from 693 px high". That report measured a scroll on phones with a notch only up to 644 px high, which agrees with it. It was not measured again here.
- When a member turns the phone and turns it back with the keyboard open, the height kept is the one above the keyboard, by reading S/lib/page-header-room.utils.ts. A tall header would then scroll away until the keyboard leaves. Behaviour 33 allows it, and no press is lost, since the mark does not change during the press. Is that wanted?
- At 1280 x 600 offline, the account scrolls 12 px. The spec promises no fit at that height for that page.

## Verdict: PASS
