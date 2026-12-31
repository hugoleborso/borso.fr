# Visual validation — The placement check reports only what a member cannot see

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, production build of `1779b8508`, served on http://localhost:5174/
- Run at: 2026-12-31T06:52:55Z
- Tooling: agent-browser 0.45.1, `pnpm screens`, `scripts/iphone.sh`

How the reports were read, since no screen shows them:

- **App in Chromium.** The build carried a Sentry address on this machine, so each `ScreenPlacementBreach` the app sent was captured and none left it. "iPhone coordinates" means a script gave `visualViewport` the offset and height of the case and moved every `getBoundingClientRect` up by `offsetTop`. It is an emulation. On `main`'s two check files, the emulation of row 01a sent the false report of `BORSOFR-S` with the same figures (element 373 to 430, visible 79 to 509, layout 682).
- **Safari on an iPhone 17 simulator.** Run [52917878422](https://github.com/hugoleborso/borso.fr/actions/runs/52917878422). I found no preview of the branch, so the branch's own `screen-placement` and `visual-viewport` modules ran on a substitute page at `example.com`, with two fields and a bar styled like the tab bar. `main`'s check ran beside them. The keyboard was open and the page scrolled: `inner` 714, `offsetTop` 212, `height` 404.

## Test data

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Visible screen past an edge | `export const PINNED_EDGE_TOLERANCE_PX = 2;` at `apps/pragma/site/src/lib/screen-placement.core.ts:3` | `offsetTop` 38, -64, 2 and 3, with no keyboard |
| Visible screen offset by the keyboard | `const furthestOffset = Math.max(layoutHeight - area.height, 0);` in the same file, `visibleSpanOf` | `BORSOFR-S`: 79, height 430, layout 682. `68ca5384`: 255, height 379, layout 634 |
| Focused field | `export const MINIMUM_VISIBLE_FIELD_PX = 16;` at line 4 of the same file | In sight at 181 to 225, under the keyboard at 481 to 525 |
| Tab bar | `data-bottom-bar` at `apps/pragma/site/src/components/organisms/BottomTabBar.tsx:24` | In place, under the keyboard, 100 px too high |
| Screens | `apps/pragma/test/screens/screen-walk.ts` | Its whole walk: usual, longest and no data |

The change adds no field, list, text or alert, so there is no length to bound.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01a | Behaviour 1 | On an iPhone whose visible screen is offset by the keyboard, a tab bar resting on the bottom of the visible screen is not reported | App on `/app`, iPhone coordinates of `BORSOFR-S` | Bar 373 to 430, 0 reports. `main`: 1 report. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/01-bar-in-place-ios.png` | PASS |
| 01b | Behaviour 1 | Same claim, real Safari | Simulator, substitute page, bar pinned by the branch's module | Bar 347 to 404 for a height of 404. Branch 0 reports, `main` 1 for the bar. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/iphone-in-place.png` | PASS |
| 02a | Behaviour 2 | In the same state, a focused field in sight is not reported | App on `/catalog/new`, coordinates of `68ca5384`, focused field set at 181 to 225 | 0 reports. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/02-field-in-sight-68ca-ios.png` | PASS |
| 02b | Behaviour 2 | Same claim, real Safari | Simulator, first field focused, page scrolled | Field 30 to 74. Branch 0 reports, `main` 1 for the field. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/iphone-in-place.png` | PASS |
| 02c | Behaviour 2, converse | A focused field under the keyboard is still reported | App with iPhone coordinates, then simulator | App: element 560 to 604, visible 79 to 458. Simulator: element 654 to 698, visible 212 to 616, a breach `main` missed. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/iphone-field-under-keyboard.png` | PASS |
| 03a | Behaviour 3 | A tab bar left under the keyboard is still reported, with its place, the visible area and the layout height in the same coordinates | App on `/app`, iPhone coordinates, bar forced to `bottom: 0` | 1 report: element 625 to 682, visible 79 to 509, layout 682. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/03-bar-under-keyboard-ios.png` | PASS |
| 03b | Behaviour 3 | Same claim, real Safari | Simulator, bar forced to `bottom: 0` | Reported: element 657 to 714, visible 212 to 616, layout 714. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/iphone-bar-under-keyboard.png` | PASS |
| 04a | Behaviour 4 | In a browser that measures boxes from the layout viewport, such as Chromium, the check answers as before | `main`'s check and the branch's on one page, 5 visible areas × 3 bar places × 3 field places, `visualViewport` values set by script, boxes left as Chromium measures them | 45 of 45 answers identical, measures included. 30 of them hold a report | PASS |
| 04b | Behaviour 4 | Same claim with a real change of window | Window shrunk from 682 to 430 px, bar in place, then 100 px too high | In place: neither reports. Too high: both report element 273 to 330, visible 0 to 430. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/04-real-resize-misplaced.png` | PASS |
| 05a | Behaviour 5 | While the page bounces past its top or its bottom by more than the tolerance of 2 px, the check waits and reports nothing | App, bar 100 px too high, `offsetTop` set to 38, -64, 3 and 2 | 38, -64 and 3: 0 reports. 2: 1 report. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/05-bounce-bottom-38.png` | PASS |
| 05b | Behaviour 5 | The scroll that ends the bounce starts it again, so a bar still out of place is reported then | App, `offsetTop` 38, then 0 after 900 ms, each with a scroll event sent by the script | Bar too high: 1 report, element 525 to 582. Bar in place: 0. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/05-bounce-ended-bar-misplaced.png` | PASS |
| 05c | Behaviour 5 | An iPhone sends that scroll event when a real bounce ends | None: `scripts/iphone.sh` has no step that scrolls by finger past the edge | None | UNVERIFIABLE |
| 06 | Behaviour 6 | The simulator driver finds a target in sight when it is, with the keyboard open and the page scrolled | Simulator, `tap #b` with the branch's driver, `offsetTop` 212 | Field 114 to 158, in sight. Old formula `false`, new formula `true`. The tap moved the focus to `#b`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/iphone-second-field.png` | PASS |
| 07 | Behaviour 7 | No screen changes | 7 screens at 375 × 682, plain and with the keyboard's offset, shot on `main`'s two check files and on the branch | 10 of 14 pictures identical to the byte. The other 4 are `/app` and `/sessions`. Compared by eye in their plain state, they differ only in the session time, which the seed sets when it loads (07:30, 07:36). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-31-0622/07-catalog-keyboard-branch.png` | PASS |
| 08 | Invariant | No scroll except one list, nothing cut, covered or squeezed | `pnpm screens pragma` | `no defect on 149 screens and sheets, 7038 measures` | PASS |
| 09 | Invariant | No unnecessary or long text | Compare the texts drawn on `main` and on the branch | The change adds no text: row 07 | PASS |

## Notes

- 05c. The spec says no bounce was measured on the simulator. Rows 05a and 05b prove what the check does with the values and the event, not that Safari sends them. If Safari sent no scroll at the end, a bar out of place would stay unreported until the next scroll, resize or focus.
- Question: should the check stay silent while a member has zoomed the page on an iPhone? A first simulator run ([52916681686](https://github.com/hugoleborso/borso.fr/actions/runs/52916681686)) zoomed by accident, inferred from fields with text under 16 px on the substitute page. Safari then gave `inner` 491, `height` 278 and `offsetTop` 275, past the limit of 213, so the check took it for a bounce. The bar was at 382 to 439, out of sight, and was not reported. `main` reported it. The spec does not mention zoom. pragma's page does not forbid it, and Safari did not zoom on `/recover` when its field was focused (`inner` stayed at 714 in run 52910691577).
- Question: is a failed tap on `pragma-music.fr/recover` acceptable for the driver? In the earlier run [52914768415](https://github.com/hugoleborso/borso.fr/actions/runs/52914768415), the driver found the second field in sight, then Appium's own tap calibration failed with `The calibration overlay has not observed this tap yet`. That step comes after the line this change fixes. The same kind of tap succeeded in run 52917878422. The cause was not looked for.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
