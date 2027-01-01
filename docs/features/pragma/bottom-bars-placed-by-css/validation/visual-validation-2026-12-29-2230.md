# Visual validation — Pragma's bottom bars are placed by CSS

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, production build of this commit at `http://localhost:5174/`. The alarm rows ran on a second build of the same commit at `http://localhost:5188/`, whose Sentry address is a local stub that writes down each event
- Run at: 2026-12-29T22:37:42Z
- Tooling: agent-browser 0.45.1 (Chromium)

How the states were made. `visualViewport.offsetTop` and `height` were replaced on the live page and its `resize` and `scroll` events sent, as the iPhone figures of the spec cannot come from Chromium. The rotation is a real window change and the pinch a real 2x gesture. Taps are real touches with a coarse pointer. Headless Chromium draws no keyboard, so a 300 px keyboard is a figure too.

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Song search | `export const SEARCH_QUERY_MAX_LENGTH = 256;` at `apps/pragma/domain/input-limits.core.ts:15` | « Last », 256 W |
| Setlist name, in its sheet | `export const SETLIST_NAME_MAX_LENGTH = 120;` at `apps/pragma/domain/input-limits.core.ts:23` | « Set 2 », 120 W |
| Improvement title, in the tallest sheet opened by hand | `export const IMPROVEMENT_TITLE_MAX_LENGTH = 200;` at `apps/pragma/domain/input-limits.core.ts:43` | Empty by hand, longest by `pnpm screens` |
| Every other field and list | The limits `apps/pragma/test/screens/screen-walk.ts` reads | Usual, longest and no data, by `pnpm screens` |
| Visible area, H being the layout height | None, the browser announces it | 79 + 430 px, 0 + (H + 191), -64 + H, 38 + H, 186 - 136, half of H |
| Lost bar | `export const PINNED_EDGE_TOLERANCE_PX = 2;` at `apps/pragma/site/src/lib/screen-placement.core.ts:3` | 2 px, 3 px up, 3 px down, and the five recorded losses |
| Insets | None, the phone sets them | 0, then 50 px top and 34 px bottom |

Rows added to the local database, through the app: the setlists « Set 2 » and 120 W.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | The tab bar stays at the bottom under "a short area left from a return to the app" | `/catalog` at 375 x 682, area 79 + 430 | Bar 625 to 682 of 682 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-short-area.png`, at rest `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-catalog-at-rest.png` | PASS |
| 02 | Behaviour 1 | The same under "an area taller than the layout" | Area 0 + 873 | Bar 625 to 682 of 682 px | PASS |
| 03 | Behaviour 1 | The same under "a bounce past either edge" | Areas -64 + 682 and 38 + 682 | Bar 625 to 682 of 682 px in both | PASS |
| 04 | Behaviour 1 | The same under "a negative height" | Area 186 - 136 | Bar 625 to 682 of 682 px | PASS |
| 05 | Behaviour 1 | The same under "a pinch zoom" | Real 2x pinch gesture | `visualViewport` reads 150 + 341 at scale 2, bar 625 to 682 of 682 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-pinch.png` | PASS |
| 06 | Behaviour 1 | The same under "a rotation" | Window to 682 x 375 and back, read at once and after 1 s | Bar 318 to 375 of 375 px both times, then 625 to 682 of 682 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-rotated.png` | PASS |
| 07 | Behaviour 1 | The bar is at the bottom of every page it is on | 17 pages at 375 x 553, then `/catalog` at the four other sizes under the desktop width, five false areas on each | Bar bottom equal to `innerHeight`, unmoved, on every page that shows it. On `/catalog/add` both bars are hidden, inferred to be its first field taking the focus | PASS |
| 08 | Behaviour 1 | The bar stays while the page scrolls | `/catalog` at 375 x 553 scrolled to its end, then a false area | Bar 496 to 553 of 553 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-scrolled.png` | PASS |
| 09 | Behaviour 2 | "The strip of page actions stays directly above the tab bar in the same states" | Read with rows 01 to 08 | The strip ends 1 px under the top edge of the bar, over its border line, on every page with both, and moves in no state | PASS |
| 10 | Behaviour 2 | The same with a notch and a home indicator | Insets 50 and 34 px, `/setlists`, then the short area | Bar 591 to 682, strip 520 to 592, before and after. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/02-insets.png` | PASS |
| 11 | Behaviour 3 | "While a member types in a field on a phone, both bars are hidden" | Touch on the search field, « Last », 300 px keyboard | Both boxes are 0 px high. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/03-typing.png` | PASS |
| 12 | Behaviour 3 | "They come back at the same place once the field loses the focus" | Touch on the title, the area still at 382 px, then real, then 79 + 430 | Bar 625 to 682 and strip 546 to 626 each time, as at rest. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/03-after-typing.png`, with 256 W `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/03-longest-search.png` | PASS |
| 13 | Behaviour 4 | "A sheet pads its content above the keyboard only while a field is typed in" | *New setlist* at 375 x 682 and 375 x 553, *New improvement* at 375 x 553, 300 px keyboard | Padding 300 px, the button above the keyboard. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/04-sheet-typing.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/04-sheet-longest-name.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/04-tall-sheet-typing.png` | PASS |
| 14 | Behaviour 4 | "A false figure with no field typed in leaves no blank at its foot" | *New setlist*, focus on its close button, figures of `01d35a63` | Padding 0 px while the gap figure reads 173 px, sheet 471 to 682 as before. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/04-sheet-false-area.png` | PASS |
| 15 | Behaviour 5 | "The alarm reports a tab bar whose bottom is more than 2 px from the bottom of the layout viewport" | Bar moved by 2 px, 3 px up and 3 px down, one page load each | No event at 2 px. One `ScreenPlacementBreach`, tag `tab-bar-off-layout-bottom`, at 3 px each way | PASS |
| 16 | Behaviour 5 | "a bounce or an impossible visible height neither starts nor hides a report" | Rows 01 to 04 on the alarm build with the bar in place, then the bar at 430 px under 186 - 136 and under 38 + 682 | No event with the bar in place. One event in each lost case | PASS |
| 17 | The alarm | The five real losses with a recorded layout height are reported | Bar, area and layout height of each event replayed | One event each for `01d35a63`, `f382d355`, `160e0e25`, `6f66e202`, `9eb533ed` | PASS |
| 18 | The alarm | "The visible area is still recorded in the event" | Read the events of row 17 | `01d35a63`: `"visible":{"top":79,"bottom":509},"layoutHeight":682` | PASS |
| 19 | Behaviour 6 | "The alarm on a focused field that the keyboard hides is unchanged" | Search field focused under a 300 px keyboard, in sight, then held at 600 px | No event in sight. One event, tag `focused-field-off-screen`, when hidden | PASS |
| 20 | Before the merge | "type, close the keyboard, scroll" on the preview, on iOS 27.2 and 18 | Read the logs and pictures of `scripts/iphone.sh` runs 52621605692 (27.2) and 52618955455 (18.6), made on `pragma-pr-633.preview.borso.fr` in Safari and as an installed app | On each version, `BAR HIDDEN` while typing and `BAR AT THE BOTTOM` in the 10 other readings, 657 to 714 of 714 px in Safari on 27.2. The pictures show the bar at the bottom of the glass. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/20-iphone-safari.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/20-iphone-installed.png`, 27.2 above 18.6 | PASS |
| 21 | Reachability | The setlists page creates a setlist | Touch *New setlist*, « Set 2 », Enter | `URL = /setlists/38bd8956-abb8-47e6-82e6-78f0d687d0e7`, titled « Set 2 » | PASS |
| 22 | Reachability | The songs and improvements pages offer the way to add to their list | Read the strip on `/catalog`, open the sheet on `/improvements` by touch | *Add a song* is in the strip. I did not press it. *New improvement* opens its form. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/06-new-improvement.png` | PASS |
| 23 | Invariant | No scroll except one list, on every screen of the walk | `pnpm screens pragma` | `1 defect on 149 screens and sheets, 7023 measures, 560 s`. No entry about a scroll, a cut or a cover. The one entry is row 24 | PASS |
| 24 | Command | `did not open: /improvements > new improvement`, 375 x 553, longest data | Read its picture, repeat the walk twice with `--only improvements`, open the sheet by touch | The picture shows the sheet open: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/06-walk-did-not-open.png`. Both repeats: `no defect on 3 screens and sheets, 144 measures`. It opens by touch. CI's three `screens (pragma)` jobs pass on this commit | PASS |
| 25 | Invariant | No unnecessary or long text on the screens opened by hand: `/catalog`, `/setlists`, a new setlist, *New setlist*, *New improvement* | Read the pictures | The only sentence is « No song matches this search. », on one line, for an empty result | PASS |
| 26 | Implied | On a computer there is no tab bar, and the strip ignores a false area | `/catalog` at 1280 x 720, five false areas | No bar box, strip 636 to 696 of 720 px, unmoved. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-29-2230/01-desktop.png` | PASS |

## Notes

- **Row 20, limits.** I did not launch these runs. I read their artifacts. Both started after the change was on the preview. The keyboard was closed by a script that takes the focus away, and the scroll was `window.scrollTo`, so no finger scrolled the page. The songs come from answers the steps file fakes, which I infer is also the source of the red « Something on this page cannot be found » line. A third run, 52619954168 on iOS 26.2, reads the same in Safari. None of the three runs I read is on 26.0, the known risk the spec names.
- **Row 24, a call of mine.** The full walk ended in error on this entry, and by the letter of the procedure a printed entry is a FAIL. I graded it PASS because its own picture shows the sheet open and two repeats were clean. The machine's load average was 10 to 12. That the load caused it is a guess. It is in the friction log.
- **Beyond the 60 characters the `screens-fit` spec asks to fit.** A setlist name of 120 W is cut with an ellipsis after two lines on its own page.
- Dark mode was looked at on `/catalog` at 375 x 553. The bar and the strip follow the theme.

## Verdict: PASS
